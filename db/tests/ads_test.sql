-- i12farm · Self-serve ads tests (Dec 2026): prices and the verified discount,
-- who may ask for which placement, admin review before payment, county slots,
-- Sponsored farm only from its own placement, upkeep of unpaid ads, settings.
-- Runs after the seed (scripts/test-db.sh).

\set farmer '00000000-0000-4000-8000-0000000000f1'
\set agent  '00000000-0000-4000-8000-0000000000a1'
\set admin  '00000000-0000-4000-8000-0000000000ad'
\set farm1  '10000000-0000-4000-8000-000000000001'
\set farm2  '10000000-0000-4000-8000-000000000002'
\set vet    '10000000-0000-4000-8000-000000000008'

reset role;
select set_config('app.user_id', '', false);
delete from public.farm_promotions;
insert into public.listings (id, farm_id, type, product_slug, title, unit, price_kes, quantity) values
  ('20000000-0000-4000-8000-0000000000a9', :'farm1', 'produce', 'fresh-milk', 'Ad milk', 'litre', 60, 100);

set role authenticated;
select set_config('app.user_id', :'farmer', false);
do $$
declare
  q record;
begin
  -- Lakeview Dairy: Homa Bay (not a busy county), verified (25% off).
  select * into q from public.ad_quote('10000000-0000-4000-8000-000000000001', 'sponsored_farm', 43::smallint, 2);
  if q.week_kes <> 200 or q.discount_pct <> 25 or q.amount_kes <> 300 then
    raise exception 'FAIL: quote % % % (want 200 a week, 25%% off, 300 for 2 weeks)', q.week_kes, q.discount_pct, q.amount_kes;
  end if;
  select * into q from public.ad_quote('10000000-0000-4000-8000-000000000001', 'prices_banner', 47::smallint, 1);
  if q.week_kes <> 1500 then raise exception 'FAIL: Nairobi banner price % (want 1500)', q.week_kes; end if;
  raise notice 'ok  weekly prices by county and the verified discount';

  begin
    perform public.request_ad('10000000-0000-4000-8000-000000000001', 'vet_spotlight', 1);
    raise exception 'FAIL: a dairy farm bought the vet spotlight';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.request_ad('10000000-0000-4000-8000-000000000001', 'sponsored_product', 1);
    raise exception 'FAIL: a product ad without a product';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.request_ad('10000000-0000-4000-8000-000000000001', 'prices_banner', 1, null, 47::smallint, null);
    raise exception 'FAIL: a banner without text';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.request_ad('10000000-0000-4000-8000-000000000002', 'sponsored_farm', 1);
    raise exception 'FAIL: someone advertised a farm they do not manage';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  placement rules and only the farm''s managers may advertise';
end $$;

select id as ad1, status as ad1_status from public.request_ad(:'farm1', 'sponsored_farm', 1) \gset
select id as ad2 from public.request_ad(:'farm1', 'sponsored_product', 2, '20000000-0000-4000-8000-0000000000a9') \gset
select id as ad3 from public.request_ad(:'farm1', 'prices_banner', 1, null, 47::smallint, 'Fresh milk daily in Homa Bay') \gset

do $$
begin
  if current_setting('app.user_id') = '' then raise exception 'lost user'; end if;
  if (select count(*) from public.farm_promotions where status = 'awaiting_review') <> 3 then
    raise exception 'FAIL: new ads should wait for review';
  end if;
  if (select county_code from public.farm_promotions where placement = 'prices_banner') <> 47
     or (select county_code from public.farm_promotions where placement = 'sponsored_farm') <> 43 then
    raise exception 'FAIL: ad county (banner picks one, others use the farm''s county)';
  end if;
  begin
    perform public.request_ad('10000000-0000-4000-8000-000000000001', 'sponsored_farm', 1);
    raise exception 'FAIL: a fourth waiting ad';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.admin_review_ad((select id from public.farm_promotions where placement = 'sponsored_farm'), true);
    raise exception 'FAIL: a farmer approved their own ad';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  new ads wait for an admin; at most 3 waiting per farm';
end $$;

-- Admin reviews.
select set_config('app.user_id', :'admin', false);
do $$
begin
  begin
    perform public.admin_review_ad((select id from public.farm_promotions where placement = 'prices_banner'), false, '');
    raise exception 'FAIL: refused without a reason';
  exception when invalid_parameter_value then null;
  end;
end $$;
select public.admin_review_ad(:'ad1', true);
select public.admin_review_ad(:'ad2', true);
select public.admin_review_ad(:'ad3', false, 'Banner text must name the product');
do $$
begin
  if (select status from public.farm_promotions where placement = 'sponsored_farm') <> 'awaiting_payment'
     or (select status from public.farm_promotions where placement = 'prices_banner') <> 'refused'
     or (select review_note from public.farm_promotions where placement = 'prices_banner') is null then
    raise exception 'FAIL: review outcome';
  end if;
  raise notice 'ok  approve opens payment; refuse keeps the reason';
end $$;

-- Farmer withdraws the refused one? Not allowed (already final). Withdraw works on waiting ads only.
select set_config('app.user_id', :'farmer', false);
do $$
begin
  begin
    perform public.cancel_ad((select id from public.farm_promotions where placement = 'prices_banner'));
    raise exception 'FAIL: withdrew a refused ad';
  exception when invalid_parameter_value then null;
  end;
  raise notice 'ok  only waiting ads can be withdrawn';
end $$;

-- Payment arrives (as the payment callback would): the ad starts now.
reset role;
update public.farm_promotions set status = 'active' where id = :'ad1';
update public.farm_promotions set status = 'active' where id = :'ad2';
do $$
begin
  if not public.farm_featured('10000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: a paid Sponsored farm ad does not sponsor the farm';
  end if;
  if (select starts_at > now() + interval '1 minute' or ends_at <> starts_at + interval '7 days'
        from public.farm_promotions where placement = 'sponsored_farm') then
    raise exception 'FAIL: a paid ad with a free slot should start now and last its weeks';
  end if;
  raise notice 'ok  a paid ad starts at once when a slot is free';
end $$;

-- Only the sponsored_farm placement makes a farm Sponsored.
update public.farm_promotions set status = 'expired' where id = :'ad1';
do $$
begin
  if public.farm_featured('10000000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: a product ad made the whole farm Sponsored';
  end if;
  raise notice 'ok  only a Sponsored farm ad sponsors the farm';
end $$;

-- Slots: with 1 Sponsored farm slot in Homa Bay, a second farm waits its turn.
update public.platform_settings set value = jsonb_set(value, '{sponsored_farm,slots}', '1') where key = 'ad_placements';
insert into public.farm_promotions (farm_id, days, amount_kes, status, placement, reviewed_at)
values (:'farm1', 7, 150, 'awaiting_payment', 'sponsored_farm', now()),
       (:'farm2', 7, 150, 'awaiting_payment', 'sponsored_farm', now());
update public.farm_promotions set status = 'active'
 where farm_id = :'farm1' and status = 'awaiting_payment' and placement = 'sponsored_farm';
update public.farm_promotions set status = 'active'
 where farm_id = :'farm2' and status = 'awaiting_payment' and placement = 'sponsored_farm';
do $$
declare
  first_end timestamptz;
  second_start timestamptz;
begin
  select ends_at into first_end from public.farm_promotions
   where farm_id = '10000000-0000-4000-8000-000000000001' and status = 'active' and placement = 'sponsored_farm';
  select starts_at into second_start from public.farm_promotions
   where farm_id = '10000000-0000-4000-8000-000000000002' and status = 'active' and placement = 'sponsored_farm';
  if second_start is distinct from first_end then
    raise exception 'FAIL: with the county''s only slot taken, the next ad should start when it frees (% vs %)', second_start, first_end;
  end if;
  if public.farm_featured('10000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: a scheduled ad shows before its start';
  end if;
  raise notice 'ok  ads wait for a free slot in their county';
end $$;
update public.platform_settings set value = jsonb_set(value, '{sponsored_farm,slots}', '6') where key = 'ad_placements';

-- Upkeep: approved ads get 3 days to be paid.
insert into public.farm_promotions (farm_id, days, amount_kes, status, placement, created_at, reviewed_at) values
  (:'vet', 7, 150, 'awaiting_payment', 'vet_spotlight', now() - interval '5 days', now() - interval '2 days'),
  (:'vet', 7, 151, 'awaiting_payment', 'vet_spotlight', now() - interval '5 days', now() - interval '4 days');
select public.run_maintenance() is not null as ran \gset
do $$
begin
  if (select status from public.farm_promotions where farm_id = '10000000-0000-4000-8000-000000000008' and amount_kes = 150) <> 'awaiting_payment'
     or (select status from public.farm_promotions where farm_id = '10000000-0000-4000-8000-000000000008' and amount_kes = 151) <> 'cancelled' then
    raise exception 'FAIL: approved ads should lapse 3 days after approval';
  end if;
  raise notice 'ok  unpaid approved ads lapse after 3 days';
end $$;

-- Settings are checked.
set role authenticated;
select set_config('app.user_id', :'admin', false);
do $$
begin
  begin
    perform public.admin_set_setting('ad_placements', '{"sponsored_farm": {"slots": 6}}');
    raise exception 'FAIL: incomplete ad placements accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.admin_set_setting('ad_verified_discount_pct', '95');
    raise exception 'FAIL: a 95%% discount accepted';
  exception when invalid_parameter_value then null;
  end;
  perform public.admin_set_setting('ads_require_review', 'false');
  raise notice 'ok  ad settings are checked';
end $$;

select set_config('app.user_id', '00000000-0000-4000-8000-0000000000a1', false);
do $$
begin
  if (select status from public.request_ad('10000000-0000-4000-8000-000000000008', 'vet_spotlight', 1, null, null, 'Farm visits across Kisumu')) <> 'awaiting_payment' then
    raise exception 'FAIL: with review off, an ad should go straight to payment';
  end if;
  raise notice 'ok  with review off, ads go straight to payment';
end $$;

reset role;
update public.platform_settings set value = 'true' where key = 'ads_require_review';
delete from public.farm_promotions;
delete from public.listings where id = '20000000-0000-4000-8000-0000000000a9';
select 'ads tests passed' as result;
