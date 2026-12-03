-- i12farm · farm ranking tests (Dec 2026): the farm list, map and search order.
-- Runs after the seed (scripts/test-db.sh).

\set admin  '00000000-0000-4000-8000-0000000000ad'
\set farmer '00000000-0000-4000-8000-0000000000f1'
\set buyer  '00000000-0000-4000-8000-0000000000b1'

reset role;
select set_config('app.user_id', '', false);

-- Anyone gets the order; the score parts stay private.
set role anon;
do $$
begin
  if not exists (select 1 from public.farm_rank_scores(43::smallint)) then
    raise exception 'FAIL: no farm scores for a visitor';
  end if;
  begin
    perform * from public.farm_rank_parts(null);
    raise exception 'FAIL: a visitor read the score parts';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  any visitor gets the order; the score parts are private';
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
  if not (select has_tours from public.farm_rank_parts(43::smallint) where farm_id = lake) then
    raise exception 'FAIL: a farm with a training listing is not marked as offering visits';
  end if;
  if (select has_tours from public.farm_rank_parts(43::smallint) where farm_id = rangwe) then
    raise exception 'FAIL: a farm without visits is marked as offering them';
  end if;
  if (select s.score - p.score from public.farm_rank_scores(43::smallint) s join public.farm_rank_parts(43::smallint) p using (farm_id)
      where farm_id = lake) <> 5 then
    raise exception 'FAIL: tour farms do not get the 5-point bonus';
  end if;
  raise notice 'ok  farms with tours or training get the tours bonus';

  -- Paying never changes the organic score.
  select score into before from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  insert into public.farm_promotions (farm_id, days, amount_kes, status, starts_at, ends_at)
  values (rangwe, 7, 200, 'active', now() - interval '1 hour', now() + interval '7 days');
  select score into after from public.farm_rank_parts(43::smallint) where farm_id = rangwe;
  if before is distinct from after then raise exception 'FAIL: a paid promotion changed the score (% → %)', before, after; end if;
  if (select f.id from public.farms_in_bbox(33.9, -4.7, 41.9, 5.0, null, 43::smallint, 50) f limit 1) <> rangwe then
    raise exception 'FAIL: the Sponsored farm is not first in the farm list';
  end if;
  raise notice 'ok  paying puts a farm first as Sponsored but leaves its score alone';

  -- After Sponsored, the farm list follows the score.
  if exists (
    select 1 from (
      select f.id, s.score, lag(s.score) over (order by f.ord) as prev
      from (select x.id, row_number() over () as ord from public.farms_in_bbox(33.9, -4.7, 41.9, 5.0, null, 43::smallint, 50) x
            where not x.featured) f
      join public.farm_rank_scores(43::smallint) s on s.farm_id = f.id) q
    where q.prev < q.score) then
    raise exception 'FAIL: the farm list is not in score order';
  end if;
  raise notice 'ok  the farm list follows the score after Sponsored farms';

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

  -- Scores stay within 0-100 (without the tours bonus).
  if exists (select 1 from public.farm_rank_parts(null) where score < 0 or score > 100) then
    raise exception 'FAIL: a score is outside 0-100';
  end if;
  raise notice 'ok  every score is between 0 and 100';
end $$;

-- The ranking parts and weights are admin-only.
set role authenticated;
select set_config('app.user_id', :'buyer', false);
do $$ begin
  begin
    perform * from public.admin_farm_rank(null);
    raise exception 'FAIL: a buyer read the ranking parts';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_set_setting('rank_weights', '{"verified": 0, "rating": 0, "popularity": 0, "nearness": 0, "completeness": 0, "reliability": 0, "tours": 0}');
    raise exception 'FAIL: a buyer changed the ranking weights';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  only admins see the ranking parts or change the weights';
end $$;

select set_config('app.user_id', :'admin', false);
do $$ begin
  if not exists (select 1 from public.admin_farm_rank(null)) then
    raise exception 'FAIL: admins see no ranking';
  end if;
  begin
    perform public.admin_set_setting('rank_weights', '{"verified": 90, "rating": 10, "popularity": 25, "nearness": 20, "completeness": 15, "reliability": 10, "tours": 5}');
    raise exception 'FAIL: a weight over 50 was accepted';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.admin_set_setting('rank_weights', '{"verified": 20}');
    raise exception 'FAIL: weights with parts missing were accepted';
  exception when sqlstate '22023' then null;
  end;
  perform public.admin_set_setting('rank_weights', '{"verified": 30, "rating": 10, "popularity": 20, "nearness": 20, "completeness": 10, "reliability": 10, "tours": 5}');
  raise notice 'ok  ranking weights are checked when saved';
end $$;

reset role;
select set_config('app.user_id', '', false);
-- Put the default weights back for the tests that follow.
update public.platform_settings
   set value = '{"verified": 20, "rating": 10, "popularity": 25, "nearness": 20, "completeness": 15, "reliability": 10, "tours": 5}'
 where key = 'rank_weights';
delete from public.farm_promotions where farm_id = '10000000-0000-4000-8000-000000000003' and amount_kes = 200 and days = 7;
select 'farm ranking tests passed' as result;
