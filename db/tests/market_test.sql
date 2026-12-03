-- i12farm · Market tests (Phase B, Dec 2026): products list, honest Hot deals,
-- trending, Sponsored quality floor, filters.
-- Runs after the seed (scripts/test-db.sh).

\set farmer '00000000-0000-4000-8000-0000000000f1'

reset role;
select set_config('app.user_id', '', false);

-- Test listings on Lakeview Dairy (owned by the dev farmer, Homa Bay, verified).
insert into public.listings (id, farm_id, type, product_slug, title, unit, price_kes, quantity) values
  ('20000000-0000-4000-8000-0000000000d1', '10000000-0000-4000-8000-000000000001', 'produce', 'honey', 'Deal honey',   'kg', 1000, 10),
  ('20000000-0000-4000-8000-0000000000d2', '10000000-0000-4000-8000-000000000001', 'produce', 'honey', 'Fake honey',   'kg', 800, 10),
  ('20000000-0000-4000-8000-0000000000d3', '10000000-0000-4000-8000-000000000001', 'produce', 'honey', 'Paused honey', 'kg', 700, 10);
update public.listings set status = 'paused' where id = '20000000-0000-4000-8000-0000000000d3';

-- d1: KES 1,000 for the last 20 days, cut to 800 now → a real deal.
update public.price_history set observed_at = now() - interval '20 days' where listing_id = '20000000-0000-4000-8000-0000000000d1';
update public.listings set price_kes = 800 where id = '20000000-0000-4000-8000-0000000000d1';

-- d2: KES 800 for 20 days, raised to 1,000 for one day, back to 800 → not a deal.
update public.price_history set observed_at = now() - interval '20 days' where listing_id = '20000000-0000-4000-8000-0000000000d2';
update public.listings set price_kes = 1000 where id = '20000000-0000-4000-8000-0000000000d2';
update public.price_history set observed_at = now() - interval '1 day'
 where listing_id = '20000000-0000-4000-8000-0000000000d2' and price_kes = 1000;
update public.listings set price_kes = 800 where id = '20000000-0000-4000-8000-0000000000d2';

set role anon;
do $$
declare
  n integer;
begin
  select count(*) into n from public.market_listings();
  if n = 0 then raise exception 'FAIL: the Market lists nothing for a visitor'; end if;
  if exists (select 1 from public.market_listings() m join public.listings l on l.id = m.id where l.status <> 'active') then
    raise exception 'FAIL: the Market lists a paused or sold-out listing';
  end if;
  if exists (select 1 from public.market_listings() m join public.farms f on f.id = m.farm_id where f.status <> 'published') then
    raise exception 'FAIL: the Market lists a listing from an unpublished farm';
  end if;
  raise notice 'ok  any visitor sees active listings of published farms only';

  if (select was_price from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d1') is distinct from 1000 then
    raise exception 'FAIL: a real price cut is not a Hot deal';
  end if;
  if (select was_price from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d2') is not null then
    raise exception 'FAIL: a price raised for a day and cut again counts as a Hot deal';
  end if;
  raise notice 'ok  Hot deals need a higher price held 7 of the last 30 days';

  if exists (select 1 from public.market_listings(43::smallint) where county_code <> 43)
     or exists (select 1 from public.market_listings(null, null, 'experience') where type <> 'experience')
     or exists (select 1 from public.market_listings(null, null, null, true) where not verified)
     or not exists (select 1 from public.market_listings(null, null, null, false, 'Deal honey!') where id = '20000000-0000-4000-8000-0000000000d1')
     or exists (select 1 from public.market_listings(null, null, null, false, 'deal honey') where id = '20000000-0000-4000-8000-0000000000d2')
     or exists (select 1 from public.market_listings(null, public.category_filter('poultry')) m
                where m.category_slug is not null and not m.category_slug = any (public.category_filter('poultry'))) then
    raise exception 'FAIL: a Market filter';
  end if;
  raise notice 'ok  county, type, verified, words and category filters';

  if exists (select 1 from public.market_listings() where mine) then
    raise exception 'FAIL: a visitor is told a listing is theirs';
  end if;
end $$;

-- Trending: 3 different devices this week; the farm's own people don't count.
reset role;
insert into public.events (name, anonymous_id, properties)
select 'listing.viewed', 'dev-' || g, '{"listing": "20000000-0000-4000-8000-0000000000d2"}' from generate_series(1, 2) g;
select set_config('app.user_id', :'farmer', false);
insert into public.events (name, user_id, properties)
select 'listing.viewed', :'farmer', '{"listing": "20000000-0000-4000-8000-0000000000d2"}' from generate_series(1, 5);
select set_config('app.user_id', '', false);
do $$ begin
  if (select trend from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d2') is not null then
    raise exception 'FAIL: a listing trends with 2 visitors (plus the owner)';
  end if;
end $$;
insert into public.events (name, anonymous_id, properties)
values ('cart.item_added', 'dev-3', '{"listing": "20000000-0000-4000-8000-0000000000d2"}');
do $$ begin
  if (select trend from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d2') is null then
    raise exception 'FAIL: a listing with 3 visitors this week does not trend';
  end if;
  raise notice 'ok  trending needs 3 different visitors this week; the farm''s own views don''t count';
end $$;

-- Sponsored needs a paid plan and passes the quality floor (a farm photo).
insert into public.farm_promotions (farm_id, days, amount_kes, status, starts_at, ends_at)
values ('10000000-0000-4000-8000-000000000001', 7, 200, 'active', now() - interval '1 hour', now() + interval '7 days');
do $$
declare
  before numeric;
begin
  if (select sponsored from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d1')
     <> exists (select 1 from public.farm_media where farm_id = '10000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: Sponsored ignores the photo rule';
  end if;
  insert into public.farm_media (farm_id, storage_path, kind) values
    ('10000000-0000-4000-8000-000000000001', 'farms/10000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000001.webp', 'photo');
  if not (select sponsored from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d1') then
    raise exception 'FAIL: a paid farm with a photo and a price is not Sponsored';
  end if;
  raise notice 'ok  Sponsored needs a paid plan, a farm photo and a price';
end $$;

-- The owner sees their own listings marked (no Add to cart for them).
set role authenticated;
select set_config('app.user_id', :'farmer', false);
do $$ begin
  if not (select mine from public.market_listings() where id = '20000000-0000-4000-8000-0000000000d1') then
    raise exception 'FAIL: the owner''s listing is not marked as theirs';
  end if;
  raise notice 'ok  owners see their own listings marked';
end $$;

reset role;
select set_config('app.user_id', '', false);
delete from public.farm_promotions where farm_id = '10000000-0000-4000-8000-000000000001' and amount_kes = 200 and days = 7;
delete from public.farm_media where storage_path = 'farms/10000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000001.webp';
delete from public.listings where id in ('20000000-0000-4000-8000-0000000000d1', '20000000-0000-4000-8000-0000000000d2', '20000000-0000-4000-8000-0000000000d3');
select 'market tests passed' as result;
