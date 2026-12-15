-- Newer Supabase projects do not auto-grant table privileges to the API roles.
-- Grants say which tables a role may touch at all; row level security
-- (see the init migration) still decides which rows.

grant usage on schema public to anon, authenticated, service_role;

-- Public reference data (sign-up screen, tracking page, bike catalogue).
grant select on public.zones, public.zone_rates, public.app_settings, public.bikes to anon;

-- Signed-in users: RLS policies restrict every one of these.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Edge functions (service role) bypass RLS and need full access.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Helpers called inside RLS policies run as the calling role.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_rider() to anon, authenticated;
