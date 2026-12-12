-- i12farm · Ad placement tests (Dec 2026): product ads fill Market Sponsored
-- slots, vet spotlight and Prices banner by county, ad stats for managers only.
-- Runs after the seed (scripts/test-db.sh).

\set farmer '00000000-0000-4000-8000-0000000000f1'
\set farm1  '10000000-0000-4000-8000-000000000001'
\set vet    '10000000-0000-4000-8000-000000000008'

reset role;
select set_config('app.user_id', '', false);
delete from public.farm_promotions;
insert into public.listings (id, farm_id, type, product_slug, title, unit, price_kes, quantity) values
  ('20000000-0000-4000-8000-0000000000b1', :'farm1', 'produce', 'fresh-milk', 'Ad milk',   'litre', 60, 100),
  ('20000000-0000-4000-8000-0000000000b2', :'farm1', 'produce', 'fresh-milk', 'Plain milk', 'litre', 65, 100);
insert into public.listing_media (listing_id, farm_id, storage_path)
values ('20000000-0000-4000-8000-0000000000b1', :'farm1', 'farms/test/ad-milk.webp');

insert into public.farm_promotions (id, farm_id, days, amount_kes, status, placement, listing_id, reviewed_at) values
  ('30000000-0000-4000-8000-0000000000a1', :'farm1', 7, 150, 'awaiting_payment', 'sponsored_product', '20000000-0000-4000-8000-0000000000b1', now()),
  ('30000000-0000-4000-8000-0000000000a2', :'vet',   7, 150, 'awaiting_payment', 'vet_spotlight', null, now()),
  ('30000000-0000-4000-8000-0000000000a3', :'farm1', 7, 150, 'awaiting_payment', 'prices_banner', null, now());
update public.farm_promotions set county_code = 47, headline = 'Fresh milk daily' where id = '30000000-0000-4000-8000-0000000000a3';
update public.farm_promotions set status = 'active';

set role anon;
do $$
begin
  if not (select sponsored from public.market_listings() where id = '20000000-0000-4000-8000-0000000000b1')
     or (select ad_id from public.market_listings() where id = '20000000-0000-4000-8000-0000000000b1')
        is distinct from '30000000-0000-4000-8000-0000000000a1' then
    raise exception 'FAIL: a paid product ad does not fill a Market Sponsored slot';
  end if;
  if (select sponsored from public.market_listings() where id = '20000000-0000-4000-8000-0000000000b2') then
    raise exception 'FAIL: another product of the farm became Sponsored';
  end if;
  if public.farm_featured('10000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: a product ad made the farm Sponsored';
  end if;
  raise notice 'ok  a product ad sponsors that product only';

  if (select count(*) from public.vet_spotlight(42::smallint)) <> 1 or exists (select 1 from public.vet_spotlight(43::smallint)) then
    raise exception 'FAIL: vet spotlight by county';
  end if;
  if (select headline from public.prices_banner(47::smallint)) is distinct from 'Fresh milk daily'
     or exists (select 1 from public.prices_banner(43::smallint)) then
    raise exception 'FAIL: Prices banner by county';
  end if;
  raise notice 'ok  vet spotlight and Prices banner show in their county only';
end $$;

-- A reported vet drops out of the spotlight.
reset role;
insert into public.farm_reports (farm_id, reason, reporter_id)
select :'vet', 'scam', id from public.profiles where id = :'farmer';
set role anon;
do $$
begin
  if exists (select 1 from public.vet_spotlight(42::smallint)) then
    raise exception 'FAIL: a farm under report stays in the spotlight';
  end if;
  raise notice 'ok  farms under report leave the spotlight';
end $$;
reset role;
delete from public.farm_reports where farm_id = :'vet';

-- Stats: two views from one device the same day count once; taps all count.
insert into public.events (name, anonymous_id, properties) values
  ('ad.seen', 'device-aaaaaaaa', '{"ad": "30000000-0000-4000-8000-0000000000a1"}'),
  ('ad.seen', 'device-aaaaaaaa', '{"ad": "30000000-0000-4000-8000-0000000000a1"}'),
  ('ad.seen', 'device-bbbbbbbb', '{"ad": "30000000-0000-4000-8000-0000000000a1"}'),
  ('ad.tapped', 'device-bbbbbbbb', '{"ad": "30000000-0000-4000-8000-0000000000a1"}');
set role authenticated;
select set_config('app.user_id', :'farmer', false);
do $$
declare
  s record;
begin
  select * into s from public.ad_stats('10000000-0000-4000-8000-000000000001') where ad_id = '30000000-0000-4000-8000-0000000000a1';
  if s.seen <> 2 or s.taps <> 1 then
    raise exception 'FAIL: ad stats seen % taps % (want 2 and 1)', s.seen, s.taps;
  end if;
  begin
    perform public.ad_stats('10000000-0000-4000-8000-000000000008');
    raise exception 'FAIL: stats of a farm the user does not manage';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  ad stats for the farm''s managers only';
end $$;

reset role;
delete from public.events where name in ('ad.seen', 'ad.tapped');
delete from public.farm_promotions;
delete from public.listings where id in ('20000000-0000-4000-8000-0000000000b1', '20000000-0000-4000-8000-0000000000b2');
select 'ad placement tests passed' as result;
