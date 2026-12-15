-- Tighten function exposure (Supabase security advisor).
-- Postgres grants EXECUTE to PUBLIC by default; expose only the RPCs the app calls.

alter function public.protect_profile_columns() set search_path = public;
alter function public.gen_tracking_code() set search_path = public;

revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public;

-- Trigger functions need no grants: triggers run them regardless of the caller.

-- Public (no login): tracking page and price preview, plus helpers used inside RLS policies.
grant execute on function public.track_delivery(text) to anon, authenticated;
grant execute on function public.quote_delivery(uuid, uuid, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_rider() to anon, authenticated;

-- Signed-in RPCs; each checks the caller's role/ownership itself.
grant execute on function public.rider_update_status(uuid, text, text) to authenticated;
grant execute on function public.cancel_delivery(uuid) to authenticated;
grant execute on function public.admin_generate_dues() to authenticated;
grant execute on function public.admin_record_payment(uuid, numeric, text) to authenticated;

-- Edge functions and cron.
grant execute on all functions in schema public to service_role;
