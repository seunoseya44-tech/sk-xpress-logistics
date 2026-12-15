-- SK Xpress Logistics: initial schema
-- Roles: customer (default), rider (dispatch), admin.
-- Bike holders (remittance / hire purchase) are customers with a bike_plan attached.

create extension if not exists pgcrypto;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  phone       text unique,
  role        text not null default 'customer' check (role in ('customer', 'rider', 'admin')),
  push_token  text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.is_rider()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'rider' and is_active);
$$;

-- New auth user -> profile. Role is never taken from client metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          nullif(new.raw_user_meta_data ->> 'phone', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users may edit their own name / push token, but not role or active flag.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql as $$
begin
  if not public.is_admin() and auth.role() <> 'service_role' then
    new.role := old.role;
    new.is_active := old.is_active;
    new.phone := old.phone;
  end if;
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- Settings & pricing
-- ---------------------------------------------------------------------------
create table public.app_settings (
  key   text primary key,
  value jsonb not null
);

insert into public.app_settings (key, value) values
  ('size_surcharge', '{"small": 0, "medium": 500, "large": 1500}'),
  ('default_delivery_price', '3000'),
  ('support_phone', '""'),
  ('support_whatsapp', '""');

create table public.zones (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  is_active  boolean not null default true,
  sort_order int not null default 0
);

-- Price between two zones (order-independent: store either direction).
create table public.zone_rates (
  from_zone_id uuid not null references public.zones (id) on delete cascade,
  to_zone_id   uuid not null references public.zones (id) on delete cascade,
  price        numeric(12, 2) not null check (price >= 0),
  primary key (from_zone_id, to_zone_id)
);

create or replace function public.quote_delivery(p_from uuid, p_to uuid, p_size text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  v_base numeric;
  v_surcharge numeric;
begin
  select price into v_base from zone_rates
   where (from_zone_id = p_from and to_zone_id = p_to)
      or (from_zone_id = p_to and to_zone_id = p_from)
   limit 1;
  if v_base is null then
    select (value #>> '{}')::numeric into v_base from app_settings where key = 'default_delivery_price';
  end if;
  select coalesce((value ->> coalesce(p_size, 'small'))::numeric, 0) into v_surcharge
    from app_settings where key = 'size_surcharge';
  return coalesce(v_base, 0) + coalesce(v_surcharge, 0);
end $$;

-- ---------------------------------------------------------------------------
-- Deliveries
-- ---------------------------------------------------------------------------
create table public.deliveries (
  id                   uuid primary key default gen_random_uuid(),
  tracking_code        text not null unique,
  customer_id          uuid not null references public.profiles (id),
  rider_id             uuid references public.profiles (id),
  pickup_address       text not null,
  pickup_zone_id       uuid references public.zones (id),
  pickup_contact_name  text not null,
  pickup_phone         text not null,
  dropoff_address      text not null,
  dropoff_zone_id      uuid references public.zones (id),
  recipient_name       text not null,
  recipient_phone      text not null,
  package_description  text not null default '',
  package_size         text not null default 'small' check (package_size in ('small', 'medium', 'large')),
  notes                text,
  price                numeric(12, 2) not null default 0,
  payment_method       text not null default 'online'
                         check (payment_method in ('online', 'cash_on_pickup', 'cash_on_delivery')),
  payment_status       text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  status               text not null default 'pending'
                         check (status in ('pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  proof_photo_path     text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index deliveries_customer_idx on public.deliveries (customer_id, created_at desc);
create index deliveries_rider_idx on public.deliveries (rider_id, status);

create table public.delivery_events (
  id          bigint generated always as identity primary key,
  delivery_id uuid not null references public.deliveries (id) on delete cascade,
  status      text not null,
  note        text,
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create or replace function public.gen_tracking_code()
returns text language plpgsql as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := 'SKX';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from deliveries where tracking_code = code);
  end loop;
  return code;
end $$;

-- Server decides price, code and initial status; customers cannot spoof them.
create or replace function public.deliveries_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.tracking_code := gen_tracking_code();
  new.price := quote_delivery(new.pickup_zone_id, new.dropoff_zone_id, new.package_size);
  if not is_admin() then
    new.customer_id := auth.uid();
    new.status := 'pending';
    new.payment_status := 'unpaid';
    new.rider_id := null;
  end if;
  return new;
end $$;

create trigger deliveries_bi before insert on public.deliveries
  for each row execute function public.deliveries_before_insert();

create or replace function public.deliveries_log_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into delivery_events (delivery_id, status, created_by)
    values (new.id, new.status, auth.uid());
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger deliveries_status_ins after insert on public.deliveries
  for each row execute function public.deliveries_log_status();
create trigger deliveries_status_upd before update on public.deliveries
  for each row execute function public.deliveries_log_status();

-- Rider moves a job forward. Only the assigned rider, only valid transitions.
create or replace function public.rider_update_status(p_delivery uuid, p_status text, p_proof_path text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  d deliveries;
begin
  select * into d from deliveries where id = p_delivery for update;
  if d.id is null or d.rider_id is distinct from auth.uid() then
    raise exception 'Not your delivery';
  end if;
  if not (
       (d.status = 'assigned'   and p_status = 'picked_up')
    or (d.status = 'picked_up'  and p_status = 'in_transit')
    or (d.status = 'in_transit' and p_status = 'delivered')
  ) then
    raise exception 'Invalid status change from % to %', d.status, p_status;
  end if;
  if p_status = 'delivered' and p_proof_path is null then
    raise exception 'Proof of delivery photo is required';
  end if;
  update deliveries
     set status = p_status,
         proof_photo_path = coalesce(p_proof_path, proof_photo_path),
         payment_status = case when p_status = 'delivered' and payment_method <> 'online' then 'paid' else payment_status end
   where id = p_delivery;
end $$;

-- Customer can cancel only before a rider picks up.
create or replace function public.cancel_delivery(p_delivery uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update deliveries set status = 'cancelled'
   where id = p_delivery and customer_id = auth.uid() and status in ('pending', 'assigned')
     and payment_status = 'unpaid';
  if not found then
    raise exception 'This delivery can no longer be cancelled here. Please contact support.';
  end if;
end $$;

-- Rider live location (one row per rider, upserted).
create table public.rider_locations (
  rider_id   uuid primary key references public.profiles (id) on delete cascade,
  lat        double precision not null,
  lng        double precision not null,
  heading    double precision,
  updated_at timestamptz not null default now()
);

-- Public tracking by code (no login). Returns only non-sensitive fields.
create or replace function public.track_delivery(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  d deliveries;
  result jsonb;
begin
  select * into d from deliveries where tracking_code = upper(trim(p_code));
  if d.id is null then
    return null;
  end if;
  select jsonb_build_object(
    'tracking_code', d.tracking_code,
    'status', d.status,
    'pickup_area', (select name from zones where id = d.pickup_zone_id),
    'dropoff_area', (select name from zones where id = d.dropoff_zone_id),
    'created_at', d.created_at,
    'rider_name', (select split_part(full_name, ' ', 1) from profiles where id = d.rider_id),
    'rider_location', case when d.status in ('picked_up', 'in_transit') then
        (select jsonb_build_object('lat', lat, 'lng', lng, 'updated_at', updated_at)
           from rider_locations where rider_id = d.rider_id) end,
    'events', coalesce((select jsonb_agg(jsonb_build_object('status', status, 'at', created_at) order by created_at)
                          from delivery_events where delivery_id = d.id), '[]'::jsonb)
  ) into result;
  return result;
end $$;

-- ---------------------------------------------------------------------------
-- Bikes: catalogue + outright purchase orders
-- ---------------------------------------------------------------------------
create table public.bikes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  price       numeric(12, 2) not null check (price >= 0),
  image_path  text,
  stock       int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.bike_orders (
  id               uuid primary key default gen_random_uuid(),
  customer_id      uuid not null references public.profiles (id),
  bike_id          uuid not null references public.bikes (id),
  amount           numeric(12, 2) not null default 0,
  status           text not null default 'pending_payment'
                     check (status in ('pending_payment', 'paid', 'processing', 'delivered', 'cancelled')),
  delivery_address text not null default '',
  notes            text,
  created_at       timestamptz not null default now()
);

create or replace function public.bike_orders_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select price into new.amount from bikes where id = new.bike_id and is_active;
  if new.amount is null then
    raise exception 'Bike not available';
  end if;
  if not is_admin() then
    new.customer_id := auth.uid();
    new.status := 'pending_payment';
  end if;
  return new;
end $$;

create trigger bike_orders_bi before insert on public.bike_orders
  for each row execute function public.bike_orders_before_insert();

-- ---------------------------------------------------------------------------
-- Bike plans: weekly remittance + hire purchase (set up by admin)
-- ---------------------------------------------------------------------------
create table public.bike_plans (
  id                 uuid primary key default gen_random_uuid(),
  holder_id          uuid not null references public.profiles (id),
  bike_id            uuid references public.bikes (id),
  bike_label         text not null default '',          -- plate / chassis no.
  plan_type          text not null check (plan_type in ('remittance', 'hire_purchase')),
  installment_amount numeric(12, 2) not null check (installment_amount > 0),
  frequency          text not null default 'weekly' check (frequency in ('weekly', 'monthly')),
  start_date         date not null default current_date,
  total_amount       numeric(12, 2),                    -- hire purchase only
  amount_paid        numeric(12, 2) not null default 0,
  status             text not null default 'active' check (status in ('active', 'completed', 'suspended')),
  notes              text,
  created_at         timestamptz not null default now(),
  constraint hp_needs_total check (plan_type <> 'hire_purchase' or total_amount is not null)
);

create index bike_plans_holder_idx on public.bike_plans (holder_id);

create table public.dues (
  id           uuid primary key default gen_random_uuid(),
  plan_id      uuid not null references public.bike_plans (id) on delete cascade,
  holder_id    uuid not null references public.profiles (id),
  period_start date not null,
  due_date     date not null,
  amount       numeric(12, 2) not null check (amount > 0),
  amount_paid  numeric(12, 2) not null default 0,
  status       text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid', 'waived')),
  created_at   timestamptz not null default now(),
  unique (plan_id, period_start)
);

create index dues_holder_idx on public.dues (holder_id, due_date);

-- Creates the current period's due for every active plan. Idempotent.
create or replace function public.generate_dues()
returns int language plpgsql security definer set search_path = public as $$
declare
  p bike_plans;
  v_period date;
  v_due date;
  v_outstanding numeric;
  v_amount numeric;
  v_count int := 0;
begin
  for p in select * from bike_plans where status = 'active' loop
    if p.frequency = 'weekly' then
      v_period := date_trunc('week', current_date)::date;          -- Monday
      v_due := v_period + 6;
    else
      v_period := date_trunc('month', current_date)::date;
      v_due := (v_period + interval '1 month' - interval '1 day')::date;
    end if;
    continue when v_period < date_trunc(case when p.frequency = 'weekly' then 'week' else 'month' end, p.start_date)::date;

    v_amount := p.installment_amount;
    if p.plan_type = 'hire_purchase' then
      select coalesce(sum(amount - amount_paid), 0) into v_outstanding
        from dues where plan_id = p.id and status in ('unpaid', 'partial');
      v_amount := least(v_amount, p.total_amount - p.amount_paid - v_outstanding);
      continue when v_amount <= 0;
    end if;

    insert into dues (plan_id, holder_id, period_start, due_date, amount)
    values (p.id, p.holder_id, v_period, v_due, v_amount)
    on conflict (plan_id, period_start) do nothing;
    if found then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end $$;

select cron.schedule('generate-dues-daily', '0 5 * * *', $$select public.generate_dues()$$);

-- ---------------------------------------------------------------------------
-- Payments (written only by edge functions using the service role)
-- ---------------------------------------------------------------------------
create table public.payments (
  id            uuid primary key default gen_random_uuid(),
  reference     text not null unique,
  payer_id      uuid not null references public.profiles (id),
  purpose       text not null check (purpose in ('delivery', 'bike_order', 'due')),
  delivery_id   uuid references public.deliveries (id),
  bike_order_id uuid references public.bike_orders (id),
  due_id        uuid references public.dues (id),
  amount        numeric(12, 2) not null,
  status        text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  channel       text,
  paid_at       timestamptz,
  raw           jsonb,
  created_at    timestamptz not null default now()
);

create index payments_payer_idx on public.payments (payer_id, created_at desc);

-- Called by the Paystack webhook / verify function after Paystack confirms.
-- Idempotent: a reference is only applied once.
create or replace function public.confirm_payment(p_reference text, p_amount_kobo bigint, p_channel text, p_raw jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  pay payments;
  v_amount numeric := p_amount_kobo / 100.0;
  d dues;
begin
  select * into pay from payments where reference = p_reference for update;
  if pay.id is null then
    return 'unknown_reference';
  end if;
  if pay.status = 'success' then
    return 'already_applied';
  end if;
  if v_amount < pay.amount then
    update payments set status = 'failed', raw = p_raw where id = pay.id;
    return 'amount_mismatch';
  end if;

  update payments set status = 'success', channel = p_channel, paid_at = now(), raw = p_raw where id = pay.id;

  if pay.purpose = 'delivery' then
    update deliveries set payment_status = 'paid' where id = pay.delivery_id;
  elsif pay.purpose = 'bike_order' then
    update bike_orders set status = 'paid' where id = pay.bike_order_id and status = 'pending_payment';
    update bikes set stock = greatest(stock - 1, 0)
     where id = (select bike_id from bike_orders where id = pay.bike_order_id);
  elsif pay.purpose = 'due' then
    update dues
       set amount_paid = amount_paid + pay.amount,
           status = case when amount_paid + pay.amount >= amount then 'paid' else 'partial' end
     where id = pay.due_id
     returning * into d;
    update bike_plans
       set amount_paid = amount_paid + pay.amount,
           status = case when plan_type = 'hire_purchase' and amount_paid + pay.amount >= total_amount
                         then 'completed' else status end
     where id = d.plan_id;
  end if;
  return 'applied';
end $$;

revoke execute on function public.confirm_payment(text, bigint, text, jsonb) from public, anon, authenticated;
revoke execute on function public.generate_dues() from public, anon, authenticated;

-- Admin: run due generation on demand (e.g. right after creating a plan).
create or replace function public.admin_generate_dues()
returns int language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  return generate_dues();
end $$;

-- Admin: record a cash / bank transfer payment received at the office.
create or replace function public.admin_record_payment(p_due uuid, p_amount numeric, p_channel text default 'cash')
returns text language plpgsql security definer set search_path = public as $$
declare
  d dues;
  v_ref text := 'MANUAL-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be positive'; end if;
  select * into d from dues where id = p_due;
  if d.id is null then raise exception 'Due not found'; end if;
  insert into payments (reference, payer_id, purpose, due_id, amount, channel)
  values (v_ref, d.holder_id, 'due', d.id, p_amount, p_channel);
  return confirm_payment(v_ref, round(p_amount * 100)::bigint, p_channel,
                         jsonb_build_object('recorded_by', auth.uid(), 'manual', true));
end $$;

grant execute on function public.admin_generate_dues() to authenticated;
grant execute on function public.admin_record_payment(uuid, numeric, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.app_settings    enable row level security;
alter table public.zones           enable row level security;
alter table public.zone_rates      enable row level security;
alter table public.deliveries      enable row level security;
alter table public.delivery_events enable row level security;
alter table public.rider_locations enable row level security;
alter table public.bikes           enable row level security;
alter table public.bike_orders     enable row level security;
alter table public.bike_plans      enable row level security;
alter table public.dues            enable row level security;
alter table public.payments        enable row level security;

-- profiles
create policy "own profile read"   on public.profiles for select using (id = auth.uid() or is_admin());
create policy "own profile update" on public.profiles for update using (id = auth.uid() or is_admin());
create policy "admin profile all"  on public.profiles for all using (is_admin()) with check (is_admin());

-- reference data: everyone signed in reads, admin writes
create policy "settings read"  on public.app_settings for select using (true);
create policy "settings admin" on public.app_settings for all using (is_admin()) with check (is_admin());
create policy "zones read"     on public.zones for select using (true);
create policy "zones admin"    on public.zones for all using (is_admin()) with check (is_admin());
create policy "rates read"     on public.zone_rates for select using (true);
create policy "rates admin"    on public.zone_rates for all using (is_admin()) with check (is_admin());
create policy "bikes read"     on public.bikes for select using (is_active or is_admin());
create policy "bikes admin"    on public.bikes for all using (is_admin()) with check (is_admin());

-- deliveries
create policy "deliveries read" on public.deliveries for select
  using (customer_id = auth.uid() or rider_id = auth.uid() or is_admin());
create policy "deliveries create" on public.deliveries for insert
  with check (auth.uid() is not null);
create policy "deliveries admin update" on public.deliveries for update
  using (is_admin()) with check (is_admin());
create policy "deliveries admin delete" on public.deliveries for delete using (is_admin());

create policy "events read" on public.delivery_events for select
  using (exists (select 1 from deliveries d where d.id = delivery_id
                 and (d.customer_id = auth.uid() or d.rider_id = auth.uid() or is_admin())));

-- rider locations
create policy "rider writes own location" on public.rider_locations for all
  using (rider_id = auth.uid() and is_rider()) with check (rider_id = auth.uid() and is_rider());
create policy "location read" on public.rider_locations for select
  using (is_admin() or rider_id = auth.uid() or exists (
    select 1 from deliveries d where d.rider_id = rider_locations.rider_id
      and d.customer_id = auth.uid() and d.status in ('picked_up', 'in_transit')));

-- bike orders
create policy "bike orders read"   on public.bike_orders for select using (customer_id = auth.uid() or is_admin());
create policy "bike orders create" on public.bike_orders for insert with check (auth.uid() is not null);
create policy "bike orders admin"  on public.bike_orders for update using (is_admin()) with check (is_admin());

-- plans & dues: holder reads own, admin manages
create policy "plans read"  on public.bike_plans for select using (holder_id = auth.uid() or is_admin());
create policy "plans admin" on public.bike_plans for all using (is_admin()) with check (is_admin());
create policy "dues read"   on public.dues for select using (holder_id = auth.uid() or is_admin());
create policy "dues admin"  on public.dues for all using (is_admin()) with check (is_admin());

-- payments: read-only to payer/admin (writes via service role only)
create policy "payments read" on public.payments for select using (payer_id = auth.uid() or is_admin());

-- RPC grants
grant execute on function public.track_delivery(text) to anon, authenticated;
grant execute on function public.quote_delivery(uuid, uuid, text) to anon, authenticated;
grant execute on function public.rider_update_status(uuid, text, text) to authenticated;
grant execute on function public.cancel_delivery(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.deliveries;
alter publication supabase_realtime add table public.rider_locations;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values
  ('bike-images', 'bike-images', true),
  ('delivery-proofs', 'delivery-proofs', false)
on conflict (id) do nothing;

create policy "bike images admin write" on storage.objects for all
  using (bucket_id = 'bike-images' and public.is_admin())
  with check (bucket_id = 'bike-images' and public.is_admin());

-- Riders upload into a folder named after their user id.
create policy "proof upload by rider" on storage.objects for insert
  with check (bucket_id = 'delivery-proofs' and public.is_rider()
              and (storage.foldername(name))[1] = auth.uid()::text);

create policy "proof read" on storage.objects for select
  using (bucket_id = 'delivery-proofs' and (
    public.is_admin()
    or (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.deliveries d
               where d.proof_photo_path = storage.objects.name and d.customer_id = auth.uid())));
