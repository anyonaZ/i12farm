-- i12farm · farm ranking (3 Dec 2026).
--
-- An organic score out of 100 for every published farm, computed live from data
-- already recorded (verification, reviews, views, contact taps, paid orders,
-- photos, prices, how reliably the farm accepts orders), plus a small bonus
-- for farms offering tours or training. The homepage (map + farm list) and
-- search order farms by it, after Sponsored (paid) farms as before. Payment
-- never feeds the score. Weights are a setting (Admin → Settings).
--
-- At pilot scale (hundreds of farms) the score is cheap to compute per request.
-- If it gets slow, the same function can fill a table from run_maintenance().

-- An earlier draft of this change (a separate Home page) reached the PR preview
-- database only; remove what it left so this file applies cleanly there too.
-- On every other database these objects never existed and this does nothing.
drop function if exists public.home_farms(smallint, integer);
drop function if exists public.current_farm_of_week(smallint);
drop function if exists public.admin_set_farm_of_week(smallint, uuid);
drop table if exists public.farm_of_week;
drop function if exists public.admin_farm_rank(smallint);
drop function if exists public.farm_rank_parts(smallint);
delete from public.platform_settings where key = 'home_sponsored_max';

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
insert into public.platform_settings (key, value, note) values
  ('rank_weights',
   '{"verified": 20, "rating": 10, "popularity": 25, "nearness": 20, "completeness": 15, "reliability": 10, "tours": 5}'::jsonb,
   'Points for each part of the organic farm score (farm list, map, search). Verified + rating = trust; tours is a bonus.')
on conflict (key) do nothing;

-- Weights can only be whole points from 0 to 50.
create or replace function public.admin_set_setting(k text, v jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  part text;
begin
  perform public.require_admin();
  if k = 'commission_bps' and ((v #>> '{}')::integer not between 0 and 3000) then
    raise exception 'Commission must be between 0 and 30%%' using errcode = '22023';
  end if;
  if k = 'pesi_collection_fee' and not public.valid_fee_rule(v) then
    raise exception 'Fee rule not valid (fees 0–5,000 KES, percent 0–10)' using errcode = '22023';
  end if;
  if k = 'pesi_payout_fees' and (jsonb_typeof(v) <> 'object'
       or exists (select 1 from jsonb_each(v) e where e.key not in ('M', 'B', 'PAYBILL', 'TILL') or not public.valid_fee_rule(e.value))) then
    raise exception 'Fee rules not valid (M, B, PAYBILL, TILL; fees 0–5,000 KES, percent 0–10)' using errcode = '22023';
  end if;
  if k = 'rank_weights' then
    if jsonb_typeof(v) <> 'object' then
      raise exception 'Ranking weights must be an object' using errcode = '22023';
    end if;
    foreach part in array array['verified', 'rating', 'popularity', 'nearness', 'completeness', 'reliability', 'tours'] loop
      if coalesce(jsonb_typeof(v -> part), '') <> 'number' or (v ->> part)::numeric not between 0 and 50 then
        raise exception 'Weight % must be 0 to 50', part using errcode = '22023';
      end if;
    end loop;
  end if;
  insert into public.platform_settings (key, value, updated_by) values (k, v, auth.uid())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
end;
$$;
revoke execute on function public.admin_set_setting(text, jsonb) from public, anon;

-- Faster "views of this farm in the last 30 days".
create index if not exists events_farm_viewed_idx on public.events ((properties ->> 'farm'), occurred_at)
  where name = 'farm.viewed';

-- ---------------------------------------------------------------------------
-- The score, part by part. Private: only admins see the parts.
-- county_filter = the county the visitor picked (null = all counties); farms in
-- it get full nearness points, others none.
-- ---------------------------------------------------------------------------
create or replace function public.farm_rank_parts(county_filter smallint default null)
returns table (
  farm_id      uuid,
  trust        numeric,
  popularity   numeric,
  nearness     numeric,
  completeness numeric,
  reliability  numeric,
  score        numeric,   -- out of 100 with the default weights
  has_tours    boolean    -- tour or training listing: gets the tours bonus in farm_rank_scores
)
language sql
stable
security definer
set search_path = public
as $$
  with w as (
    select coalesce((select value from public.platform_settings where key = 'rank_weights'), '{}'::jsonb) as v
  ),
  base as (
    select f.id, f.county_code, f.verified_at is not null as verified, f.owner_id, f.managed_by, f.updated_at
    from public.farms f
    where f.status = 'published'
  ),
  activity as (
    -- Views (one per visitor per day, not the farm's own people), contact taps
    -- and paid orders in the last 30 days.
    select b.id,
           coalesce((select count(distinct (coalesce(e.user_id::text, e.anonymous_id), e.occurred_at::date))
                     from public.events e
                     where e.name = 'farm.viewed' and e.properties ->> 'farm' = b.id::text
                       and e.occurred_at > now() - interval '30 days'
                       and (e.user_id is null or e.user_id not in (coalesce(b.owner_id, '00000000-0000-0000-0000-000000000000'::uuid),
                                                                    coalesce(b.managed_by, '00000000-0000-0000-0000-000000000000'::uuid)))), 0)
           + 3 * coalesce((select count(*) from public.contact_events ce
                           where ce.farm_id = b.id and ce.created_at > now() - interval '30 days'
                             and (ce.actor_id is null or ce.actor_id not in (coalesce(b.owner_id, '00000000-0000-0000-0000-000000000000'::uuid),
                                                                               coalesce(b.managed_by, '00000000-0000-0000-0000-000000000000'::uuid)))), 0)
           + 8 * coalesce((select count(*) from public.orders o
                           where o.farm_id = b.id and o.paid_at > now() - interval '30 days'), 0) as actions
    from base b
  ),
  parts as (
    select b.id, b.county_code, b.verified,
           a.actions,
           r.n as reviews, r.avg_rating,
           exists (select 1 from public.farm_media m where m.farm_id = b.id and m.kind = 'photo') as has_photo,
           exists (select 1 from public.listings l where l.farm_id = b.id and l.status = 'active' and l.price_kes is not null) as has_price,
           exists (select 1 from public.listings l where l.farm_id = b.id and l.status = 'active' and coalesce(l.quantity, 1) > 0) as in_stock,
           greatest(b.updated_at, coalesce((select max(l.updated_at) from public.listings l where l.farm_id = b.id), b.updated_at))
             > now() - interval '14 days' as fresh,
           exists (select 1 from public.listings l where l.farm_id = b.id and l.status = 'active' and l.type = 'experience') as has_tours,
           -- Of the paid orders in the last 90 days that the farm has answered
           -- (or let run out), the share it accepted.
           (select count(*) filter (where exists (select 1 from public.order_status_history h
                                                   where h.order_id = o.id and h.to_status = 'accepted'))::numeric
                   / nullif(count(*) filter (where o.status not in ('paid', 'awaiting_payment', 'cancelled')
                                               or exists (select 1 from public.order_status_history h
                                                          where h.order_id = o.id and h.to_status = 'accepted')), 0)
            from public.orders o
            where o.farm_id = b.id and o.paid_at > now() - interval '90 days') as accept_share
    from base b
    join activity a on a.id = b.id
    left join lateral (
      select count(*)::integer as n, avg(rv.rating)::numeric as avg_rating from public.reviews rv where rv.farm_id = b.id
    ) r on true
  ),
  top as (
    -- Popularity is compared within each county, so a busy Nairobi farm does
    -- not drown out every farm in Migori.
    select county_code, max(actions) as most from parts group by county_code
  ),
  scored as (
    select p.id,
           (case when p.verified then (w.v ->> 'verified')::numeric else 0 end
            + case when p.reviews >= 3 then (w.v ->> 'rating')::numeric * greatest(p.avg_rating - 1, 0) / 4 else 0 end) as trust,
           case when t.most > 0 then (w.v ->> 'popularity')::numeric * ln(1 + p.actions) / ln(1 + t.most) else 0 end as popularity,
           case when county_filter is null or p.county_code = county_filter then (w.v ->> 'nearness')::numeric else 0 end as nearness,
           (w.v ->> 'completeness')::numeric
             * ((case when p.has_photo then 5 else 0 end) + (case when p.has_price then 4 else 0 end)
                + (case when p.in_stock then 3 else 0 end) + (case when p.fresh then 3 else 0 end)) / 15 as completeness,
           -- No answered paid orders yet: a neutral 70%.
           (w.v ->> 'reliability')::numeric * coalesce(p.accept_share, 0.7) as reliability,
           p.has_tours
    from parts p
    join top t on t.county_code = p.county_code
    cross join w
  )
  select s.id, round(s.trust::numeric, 1), round(s.popularity::numeric, 1), round(s.nearness::numeric, 1),
         round(s.completeness::numeric, 1), round(s.reliability::numeric, 1),
         round((s.trust + s.popularity + s.nearness + s.completeness + s.reliability)::numeric, 1),
         s.has_tours
  from scored s;
$$;
revoke execute on function public.farm_rank_parts(smallint) from public, anon, authenticated;

-- What the admin screen shows (parts per farm).
create or replace function public.admin_farm_rank(county_filter smallint default null)
returns table (farm_id uuid, name text, county_name text, verified boolean, featured boolean,
               trust numeric, popularity numeric, nearness numeric, completeness numeric, reliability numeric,
               score numeric, has_tours boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return query
    select r.farm_id, f.name, c.name, f.verified_at is not null, public.farm_featured(f.id),
           r.trust, r.popularity, r.nearness, r.completeness, r.reliability, r.score, r.has_tours
    from public.farm_rank_parts(county_filter) r
    join public.farms f on f.id = r.farm_id
    join public.counties c on c.code = f.county_code
    where county_filter is null or f.county_code = county_filter
    order by r.score desc, f.name;
end;
$$;
revoke execute on function public.admin_farm_rank(smallint) from public, anon;
grant execute on function public.admin_farm_rank(smallint) to authenticated;

-- The score alone (no parts) plus the tours bonus, for ordering the farm list,
-- map and search as any visitor.
create or replace function public.farm_rank_scores(county_filter smallint default null)
returns table (farm_id uuid, score numeric)
language sql
stable
security definer
set search_path = public
as $$
  select r.farm_id,
         r.score + case when r.has_tours
                        then coalesce((select (value ->> 'tours')::numeric from public.platform_settings where key = 'rank_weights'), 5)
                        else 0 end
  from public.farm_rank_parts(county_filter) r;
$$;
grant execute on function public.farm_rank_scores(smallint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- The farm list and map now order by Sponsored, then the organic score (was
-- Featured → verified → newest); search by text match, Sponsored, then score.
-- ---------------------------------------------------------------------------
create or replace function public.farms_in_bbox(
  min_lng double precision,
  min_lat double precision,
  max_lng double precision,
  max_lat double precision,
  category_filter text[] default null,
  county_filter   smallint default null,
  max_rows        integer default 500
)
returns table (
  id uuid, slug text, name text, farmer_name text, categories text[], county_code smallint, county_name text,
  place_name text, lng double precision, lat double precision, verified boolean, cover_path text,
  min_price_kes numeric, min_price_unit text, listing_count integer, rating numeric, review_count integer,
  featured boolean
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select f.id, f.slug, f.name, f.farmer_name, f.categories, f.county_code, c.name, f.place_name,
         st_x(f.public_location::geometry), st_y(f.public_location::geometry),
         f.verified_at is not null,
         (select m.storage_path from public.farm_media m
           where m.farm_id = f.id and m.kind = 'photo' order by m.position, m.created_at limit 1),
         p.price_kes, p.unit,
         (select count(*)::integer from public.listings l where l.farm_id = f.id and l.status = 'active'),
         r.avg_rating, r.n,
         public.farm_featured(f.id) as featured
  from public.farms f
  join public.counties c on c.code = f.county_code
  left join public.farm_rank_scores(county_filter) s on s.farm_id = f.id
  left join lateral (
    select l.price_kes, l.unit from public.listings l
    where l.farm_id = f.id and l.status = 'active' and l.price_kes is not null
    order by l.price_kes limit 1
  ) p on true
  left join lateral (
    select round(avg(rv.rating)::numeric, 1) as avg_rating, count(*)::integer as n
    from public.reviews rv where rv.farm_id = f.id
  ) r on true
  where f.status = 'published'
    and f.public_location is not null
    and f.public_location && st_makeenvelope(min_lng, min_lat, max_lng, max_lat, 4326)::geography
    and (category_filter is null or f.categories && category_filter)
    and (county_filter is null or f.county_code = county_filter)
  order by public.farm_featured(f.id) desc, s.score desc nulls last, f.published_at desc
  limit least(greatest(max_rows, 1), 1000);
$$;

-- Search: text match first, then Sponsored (as promised to Featured buyers), then the organic score.
create or replace function public.search_farms(
  q               text,
  category_filter text[] default null,
  county_filter   smallint default null,
  max_rows        integer default 50
)
returns table (
  id uuid, slug text, name text, farmer_name text, categories text[], county_code smallint, county_name text,
  place_name text, lng double precision, lat double precision, verified boolean, cover_path text,
  min_price_kes numeric, min_price_unit text, listing_count integer, rating numeric, review_count integer,
  featured boolean
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with terms as (
    select array_remove(regexp_split_to_array(public.search_fold(q), ' '), '') as words
  ),
  hay as (
    select f.id as farm_id, f.categories,
           public.search_fold(concat_ws(' ', f.name, f.farmer_name, f.place_name, c.name, li.text, ca.text)) as text
    from public.farms f
    join public.counties c on c.code = f.county_code
    left join lateral (
      select string_agg(concat_ws(' ', l.title, pr.name_en, pr.name_sw), ' ') as text
      from public.listings l left join public.products pr on pr.slug = l.product_slug
      where l.farm_id = f.id and l.status in ('active', 'sold_out')
    ) li on true
    left join lateral (
      select string_agg(fc.name_en || ' ' || fc.name_sw, ' ') as text
      from public.farm_categories fc where fc.slug = any (f.categories)
    ) ca on true
    where f.status = 'published'
      and (category_filter is null or f.categories && category_filter)
      and (county_filter is null or f.county_code = county_filter)
  ),
  scored as (
    -- Every word must match: exactly (anywhere in the farm's text), through an
    -- alias for one of the farm's types, or (4+ letters) as a close spelling.
    select h.farm_id,
           sum(case when position(w in h.text) > 0 then 2
                    when exists (select 1 from public.search_aliases a where a.term = w and a.category_slug = any (h.categories)) then 2
                    when length(w) >= 5 and word_similarity(w, h.text) >= 0.45 then 1
                    when length(w) = 4 and word_similarity(w, h.text) >= 0.6 then 1
                    else -1000 end) as score
    from hay h, terms, unnest(terms.words) w
    where cardinality(terms.words) > 0
    group by h.farm_id
  )
  select f.id, f.slug, f.name, f.farmer_name, f.categories, f.county_code, c.name, f.place_name,
         case when f.public_location is null then null else st_x(f.public_location::geometry) end,
         case when f.public_location is null then null else st_y(f.public_location::geometry) end,
         f.verified_at is not null,
         (select m.storage_path from public.farm_media m
           where m.farm_id = f.id and m.kind = 'photo' order by m.position, m.created_at limit 1),
         p.price_kes, p.unit,
         (select count(*)::integer from public.listings l where l.farm_id = f.id and l.status = 'active'),
         r.avg_rating, r.n,
         public.farm_featured(f.id) as featured
  from scored s
  join public.farms f on f.id = s.farm_id
  join public.counties c on c.code = f.county_code
  left join public.farm_rank_scores(county_filter) rk on rk.farm_id = f.id
  left join lateral (
    select l.price_kes, l.unit from public.listings l
    where l.farm_id = f.id and l.status = 'active' and l.price_kes is not null
    order by l.price_kes limit 1
  ) p on true
  left join lateral (
    select round(avg(rv.rating)::numeric, 1) as avg_rating, count(*)::integer as n
    from public.reviews rv where rv.farm_id = f.id
  ) r on true
  where s.score > 0
  order by s.score desc, public.farm_featured(f.id) desc, rk.score desc nulls last, f.published_at desc
  limit least(greatest(max_rows, 1), 200);
$$;
