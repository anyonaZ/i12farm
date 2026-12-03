-- i12farm · farm categories v2 tests (Dec 2026: 9 groups, activities under each).
-- Runs after the seed (scripts/test-db.sh).

reset role;
select set_config('app.user_id', '', false);

do $$
declare
  n integer;
begin
  if (select count(*) from public.farm_category_groups where active) <> 9 then
    raise exception 'FAIL: expected 9 category groups';
  end if;
  if exists (select 1 from public.farm_categories where active and group_slug is null) then
    raise exception 'FAIL: an active activity has no group';
  end if;
  if exists (select 1 from public.farm_categories where group_slug is null and active) or
     (select count(*) from public.farm_categories where group_slug is not null and active) <> 44 then
    raise exception 'FAIL: expected the 44 activities from the categories sheet';
  end if;
  raise notice 'ok  9 groups, 44 activities, the old 16 types switched off';

  if exists (select 1 from public.products p left join public.farm_categories c on c.slug = p.category_slug
             where p.active and p.category_slug is not null and not coalesce(c.active, false)) then
    raise exception 'FAIL: a product still points at a switched-off type';
  end if;
  if exists (select 1 from public.farms f, unnest(f.categories) c
             where not exists (select 1 from public.farm_categories fc where fc.slug = c and fc.active)) then
    raise exception 'FAIL: a farm still has a switched-off type';
  end if;
  raise notice 'ok  every product and farm uses the new activities';

  if (select listing_type from public.products where slug = 'vet-visit') <> 'service'
     or (select listing_type from public.products where slug = 'farm-tour') <> 'experience'
     or (select listing_type from public.products where slug = 'dairy-heifer') <> 'livestock'
     or (select listing_type from public.products where slug = 'hay') <> 'input'
     or (select listing_type from public.products where slug = 'tractor-ploughing') <> 'service' then
    raise exception 'FAIL: product listing types';
  end if;
  raise notice 'ok  each product carries its own listing type';

  if public.category_filter('poultry') @> array['broiler-production', 'layer-egg-production']::text[] is not true
     or public.category_filter('vet-services') <> array['vet-services']
     or public.category_filter(null) is not null then
    raise exception 'FAIL: category_filter';
  end if;
  raise notice 'ok  a group filter means every activity in it';
end $$;

-- Old type names are refused for new farms.
set role authenticated;
select set_config('app.user_id', '00000000-0000-4000-8000-0000000000f1', false);
do $$ begin
  begin
    insert into public.farms (owner_id, name, categories, county_code) values (auth.uid(), 'Old Type Farm', '{poultry}', 43);
    raise exception 'FAIL: a switched-off type was accepted';
  exception when foreign_key_violation then null;
  end;
  raise notice 'ok  the old types cannot be picked any more';
end $$;

-- Anonymous map and search use the group filter.
set role anon;
select set_config('app.user_id', '', false);
do $$
declare
  n integer;
begin
  select count(*) into n from public.farms_in_bbox(33.9, -4.7, 41.9, 5.0, public.category_filter('experts'), null, 500);
  if n < 1 then raise exception 'FAIL: Experts group found no vet'; end if;
  select count(*) into n from public.farms_in_bbox(33.9, -4.7, 41.9, 5.0, public.category_filter('livestock-dairy'), null, 500)
    where 'dairy-farming' = any (categories);
  if n < 1 then raise exception 'FAIL: Livestock group found no dairy farm'; end if;
  raise notice 'ok  the map filters by group';
end $$;

reset role;
select 'All categories tests passed.';
