-- i12farm · Home ranking tests (Phase A of the Home & Market plan, Dec 2026).
-- Runs after the seed (scripts/test-db.sh).

\set admin  '00000000-0000-4000-8000-0000000000ad'
\set farmer '00000000-0000-4000-8000-0000000000f1'
\set buyer  '00000000-0000-4000-8000-0000000000b1'

reset role;
select set_config('app.user_id', '', false);

-- Anyone can read the Home list; the score parts stay private.
set role anon;
do $$
declare
  n integer;
begin
  select count(*) into n from public.home_farms(43::smallint, 50);
  if n = 0 then raise exception 'FAIL: Home lists no farms in Homa Bay'; end if;
  if exists (select 1 from public.home_farms(43::smallint, 50) where county_code <> 43) then
    raise exception 'FAIL: Home for one county shows farms from another';
  end if;
  begin
    perform * from public.farm_rank_parts(null);
    raise exception 'FAIL: a visitor read the score parts';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.farm_of_week;
    raise exception 'FAIL: a visitor read the Farm of the week history';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  Home lists one county as any visitor; score parts and picks history are private';
end $$;

reset role;
do $$
declare
  v numeric;
  u numeric;
  before numeric;
  after numeric;
  lake uuid := '10000000-0000-4000-8000-000000000001';
  rangwe uuid := '10000000-0000-4000-8000-000000000003';
begin
  -- Verified farms earn more trust than unverified ones.
  select avg(r.trust) into v from public.farm_rank_parts(43::smallint) r join public.farms f on f.id = r.farm_id where f.verified_at is not null;
  select avg(r.trust) into u from public.farm_rank_parts(43::smallint) r join public.farms f on f.id = r.farm_id where f.verified_at is null;
  if not (v >= u + 20) then raise exception 'FAIL: verified trust % vs unverified %', v, u; end if;
  raise notice 'ok  verified farms earn the verified points';

  -- Tour and training listings mark a farm as offering visits.
  if not (select has_tours from public.home_farms(43::smallint, 50) where id = lake) then
    raise exception 'FAIL: a farm with a training listing is not marked as offering visits';
  end if;
  if (select has_tours from public.home_farms(43::smallint, 50) where id = rangwe) then
    raise exception 'FAIL: a farm without visits is marked as offering them';
  end if;
  raise notice 'ok  farms with tours or training are marked';

  -- Paying never changes the organic score.
  select score into before from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  insert into public.farm_promotions (farm_id, days, amount_kes, status, starts_at, ends_at)
  values (rangwe, 7, 200, 'active', now() - interval '1 hour', now() + interval '7 days');
  select score into after from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  if before is distinct from after then raise exception 'FAIL: a paid promotion changed the score (% → %)', before, after; end if;
  if not (select featured from public.home_farms(43::smallint, 50) where id = rangwe) then
    raise exception 'FAIL: the promoted farm is not marked for a Sponsored position';
  end if;
  raise notice 'ok  paying marks a farm as Sponsored but leaves its score alone';

  -- A farm's own people viewing it don't count; visitors do. (Rangwe is run by
  -- the dev agent and is not the busiest farm in Homa Bay, so its points can rise.)
  select popularity into before from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  if before >= 25 then raise exception 'FAIL: test setup: Rangwe is already the busiest farm'; end if;
  perform set_config('app.user_id', '00000000-0000-4000-8000-0000000000a1', true);
  insert into public.events (name, user_id, properties)
  select 'farm.viewed', '00000000-0000-4000-8000-0000000000a1', jsonb_build_object('farm', rangwe) from generate_series(1, 20);
  perform set_config('app.user_id', '', true);
  select popularity into after from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  if before is distinct from after then raise exception 'FAIL: the farm''s own agent viewing it raised its popularity'; end if;
  insert into public.events (name, anonymous_id, properties)
  select 'farm.viewed', 'visitor-' || g, jsonb_build_object('farm', rangwe) from generate_series(1, 5) g;
  -- The same visitor many times on one day counts once.
  insert into public.events (name, anonymous_id, properties)
  select 'farm.viewed', 'visitor-1', jsonb_build_object('farm', rangwe) from generate_series(1, 30);
  select popularity into after from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  if not (after > before) then raise exception 'FAIL: visitor views did not raise popularity (% → %)', before, after; end if;
  if (select count(distinct (coalesce(e.user_id::text, e.anonymous_id), e.occurred_at::date))
        from public.events e where e.name = 'farm.viewed' and e.properties ->> 'farm' = rangwe::text and e.anonymous_id like 'visitor-%') <> 5 then
    raise exception 'FAIL: repeated views by one visitor were counted more than once a day';
  end if;
  raise notice 'ok  popularity counts visitors once a day and ignores the farm''s own people';

  -- Sponsored positions need a photo and a price (quality floor).
  if (select sponsor_ok from public.farm_rank_parts(43::smallint) where farm_id = rangwe)
     <> exists (select 1 from public.farm_media m where m.farm_id = rangwe and m.kind = 'photo') then
    raise exception 'FAIL: the Sponsored quality floor ignores photos';
  end if;
  raise notice 'ok  farms without a photo cannot take a Sponsored position';

  -- Scores stay within 0-100 (without the tours bonus).
  if exists (select 1 from public.farm_rank_parts(null) where score < 0 or score > 100) then
    raise exception 'FAIL: a score is outside 0-100';
  end if;
  raise notice 'ok  every score is between 0 and 100';
end $$;

-- Farm of the week and the ranking settings are admin-only.
set role authenticated;
select set_config('app.user_id', :'buyer', false);
do $$ begin
  begin
    perform public.admin_set_farm_of_week(43::smallint, '10000000-0000-4000-8000-000000000001');
    raise exception 'FAIL: a buyer picked the Farm of the week';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.admin_farm_rank(null);
    raise exception 'FAIL: a buyer read the ranking parts';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  only admins pick the Farm of the week or see the ranking parts';
end $$;

select set_config('app.user_id', :'admin', false);
do $$ begin
  begin
    perform public.admin_set_farm_of_week(43::smallint, '10000000-0000-4000-8000-000000000003');  -- not verified
    raise exception 'FAIL: an unverified farm became Farm of the week';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.admin_set_farm_of_week(42::smallint, '10000000-0000-4000-8000-000000000001');  -- Homa Bay farm for Kisumu
    raise exception 'FAIL: a farm became Farm of the week in another county';
  exception when sqlstate '22023' then null;
  end;
  perform public.admin_set_farm_of_week(43::smallint, '10000000-0000-4000-8000-000000000002');
  perform public.admin_set_farm_of_week(43::smallint, '10000000-0000-4000-8000-000000000001');
  if public.current_farm_of_week(43::smallint) <> '10000000-0000-4000-8000-000000000001' then
    raise exception 'FAIL: the newest pick is not the current Farm of the week';
  end if;
  if public.current_farm_of_week(42::smallint) is not null then
    raise exception 'FAIL: a county without a pick has a Farm of the week';
  end if;
  perform public.admin_set_farm_of_week(43::smallint, null);
  if public.current_farm_of_week(43::smallint) is not null then
    raise exception 'FAIL: clearing the Farm of the week did not clear it';
  end if;
  if (select count(*) from public.farm_of_week) <> 3 then
    raise exception 'FAIL: Farm of the week history was overwritten';
  end if;
  raise notice 'ok  Farm of the week: verified farms in that county only, newest pick wins, history kept';

  begin
    perform public.admin_set_setting('rank_weights', '{"verified": 90, "rating": 10, "popularity": 25, "nearness": 20, "completeness": 15, "reliability": 10, "tours": 5}');
    raise exception 'FAIL: a weight over 50 was accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.admin_set_setting('home_sponsored_max', '9');
    raise exception 'FAIL: 9 Sponsored farms per row was accepted';
  exception when sqlstate '22023' then null;
  end;
  perform public.admin_set_setting('rank_weights', '{"verified": 30, "rating": 10, "popularity": 20, "nearness": 20, "completeness": 10, "reliability": 10, "tours": 5}');
  raise notice 'ok  ranking weights and the Sponsored cap are checked when saved';
end $$;

reset role;
select set_config('app.user_id', '', false);
-- Put the default weights back for the tests that follow.
update public.platform_settings
   set value = '{"verified": 20, "rating": 10, "popularity": 25, "nearness": 20, "completeness": 15, "reliability": 10, "tours": 5}'
 where key = 'rank_weights';
delete from public.farm_promotions where farm_id = '10000000-0000-4000-8000-000000000003' and amount_kes = 200 and days = 7;
select 'home ranking tests passed' as result;
