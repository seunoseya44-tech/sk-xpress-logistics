-- Optional starter data for a new project. Edit areas and prices to match SK Xpress.
insert into public.zones (name, sort_order) values
  ('Ikeja', 1), ('Yaba', 2), ('Surulere', 3), ('Lekki', 4), ('Victoria Island', 5), ('Ikorodu', 6)
on conflict (name) do nothing;

-- Example rate (both directions): Ikeja <-> Yaba = ₦2,500
insert into public.zone_rates (from_zone_id, to_zone_id, price)
select a.id, b.id, 2500 from public.zones a, public.zones b
where a.name = 'Ikeja' and b.name = 'Yaba'
on conflict do nothing;

-- Make the first admin (run after that person has signed up in the app):
-- update public.profiles set role = 'admin' where phone = '2348031234567';
