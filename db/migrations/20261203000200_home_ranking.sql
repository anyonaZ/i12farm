-- i12farm · Phase A of the Home & Market plan (3 Dec 2026).
--
-- 1. An organic score out of 100 for every published farm, computed live from
--    data already recorded (verification, reviews, views, contact taps, paid
--    orders, photos, prices, how reliably the farm accepts orders). Payment
--    never feeds the score: paid farms only take labelled Sponsored positions,
--    which the app places on top of this order.
-- 2. "Farm of the week" picked by an admin per county (or for all counties),
--    kept as history (never overwritten).
-- 3. Settings: the score weights and the Sponsored cap per row.
--
-- At pilot scale (hundreds of farms) the score is cheap to compute per request.
-- If it gets slow, the same function can fill a table from run_maintenance().

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
insert into public.platform_settings (key, value, note) values
  ('rank_weights',
   '{"verified": 20, "rating": 10, "popularity": 25, "nearness": 20, "completeness": 15, "reliability": 10, "tours": 5}'::jsonb,
   'Points for each part of the organic farm score (Home, Map, search). Verified + rating = trust.'),
  ('home_sponsored_max', '3', 'Most Sponsored farms in a Home row of 10 (positions 1, 4 and 7).')
on conflict (key) do nothing;

-- Weights can only be whole points from 0 to 50; the Sponsored cap 0 to 5.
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
      if jsonb_typeof(v -> part) <> 'number' or (v ->> part)::numeric not between 0 and 50 then
        raise exception 'Weight % must be 0 to 50', part using errcode = '22023';
      end if;
    end loop;
  end if;
  if k = 'home_sponsored_max' and ((v #>> '{}')::integer not between 0 and 5) then
    raise exception 'Sponsored farms per row must be 0 to 5' using errcode = '22023';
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
-- it get full nearness points, others none (Home only lists the picked county,
-- so today this mainly matters for "all counties").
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
  has_tours    boolean,
  sponsor_ok   boolean    -- passes the quality floor for Sponsored positions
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
           exists (select 1 from public.farm_reports fr where fr.farm_id = b.id and fr.resolved_at is null) as reported,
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
           p.has_tours,
           p.has_photo and p.has_price and not p.reported and coalesce(p.accept_share, 1) >= 0.5 as sponsor_ok
    from parts p
    join top t on t.county_code = p.county_code
    cross join w
  )
  select s.id, round(s.trust::numeric, 1), round(s.popularity::numeric, 1), round(s.nearness::numeric, 1),
         round(s.completeness::numeric, 1), round(s.reliability::numeric, 1),
         round((s.trust + s.popularity + s.nearness + s.completeness + s.reliability)::numeric, 1),
         s.has_tours, s.sponsor_ok
  from scored s;
$$;
revoke execute on function public.farm_rank_parts(smallint) from public, anon, authenticated;

-- What the admin screen shows (parts per farm).
create or replace function public.admin_farm_rank(county_filter smallint default null)
returns table (farm_id uuid, name text, county_name text, verified boolean, featured boolean,
               trust numeric, popularity numeric, nearness numeric, completeness numeric, reliability numeric,
               score numeric, has_tours boolean, sponsor_ok boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  return query
    select r.farm_id, f.name, c.name, f.verified_at is not null, public.farm_featured(f.id),
           r.trust, r.popularity, r.nearness, r.completeness, r.reliability, r.score, r.has_tours, r.sponsor_ok
    from public.farm_rank_parts(county_filter) r
    join public.farms f on f.id = r.farm_id
    join public.counties c on c.code = f.county_code
    where county_filter is null or f.county_code = county_filter
    order by r.score desc, f.name;
end;
$$;
revoke execute on function public.admin_farm_rank(smallint) from public, anon;
grant execute on function public.admin_farm_rank(smallint) to authenticated;

-- ---------------------------------------------------------------------------
-- Home: published farms with their public summary, score, tours flag and
-- whether they may take a Sponsored position. Scores are public only as the
-- order they produce; the parts stay private.
-- ---------------------------------------------------------------------------
create or replace function public.home_farms(county_filter smallint default null, max_rows integer default 200)
returns table (
  id uuid, slug text, name text, farmer_name text, categories text[], county_code smallint, county_name text,
  place_name text, lng double precision, lat double precision, verified boolean, cover_path text,
  min_price_kes numeric, min_price_unit text, listing_count integer, rating numeric, review_count integer,
  featured boolean, score numeric, has_tours boolean, sponsor_ok boolean, published_at timestamptz
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select f.id, f.slug, f.name, f.farmer_name, f.categories, f.county_code, c.name, f.place_name,
         case when f.public_location is null then null else st_x(f.public_location::geometry) end,
         case when f.public_location is null then null else st_y(f.public_location::geometry) end,
         f.verified_at is not null,
         (select m.storage_path from public.farm_media m
           where m.farm_id = f.id and m.kind = 'photo' order by m.position, m.created_at limit 1),
         p.price_kes, p.unit,
         (select count(*)::integer from public.listings l where l.farm_id = f.id and l.status = 'active'),
         rv.avg_rating, rv.n,
         public.farm_featured(f.id),
         -- Tour farms get a small bonus on Home (weights.tours).
         (r.score + case when r.has_tours
                        then coalesce((select (value ->> 'tours')::numeric from public.platform_settings where key = 'rank_weights'), 5)
                        else 0 end) as home_score,
         r.has_tours, r.sponsor_ok, f.published_at
  from public.farm_rank_parts(county_filter) r
  join public.farms f on f.id = r.farm_id
  join public.counties c on c.code = f.county_code
  left join lateral (
    select l.price_kes, l.unit from public.listings l
    where l.farm_id = f.id and l.status = 'active' and l.price_kes is not null
    order by l.price_kes limit 1
  ) p on true
  left join lateral (
    select round(avg(x.rating)::numeric, 1) as avg_rating, count(*)::integer as n
    from public.reviews x where x.farm_id = f.id
  ) rv on true
  where f.status = 'published'
    and (county_filter is null or f.county_code = county_filter)
  order by home_score desc, f.published_at desc
  limit least(greatest(max_rows, 1), 500);
$$;
grant execute on function public.home_farms(smallint, integer) to anon, authenticated;

-- The score alone (no parts), for ordering the map and search as any visitor.
create or replace function public.farm_rank_scores(county_filter smallint default null)
returns table (farm_id uuid, score numeric)
language sql
stable
security definer
set search_path = public
as $$
  select r.farm_id, r.score from public.farm_rank_parts(county_filter) r;
$$;
grant execute on function public.farm_rank_scores(smallint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Map and search now use the organic score after Sponsored (map) or text match
-- (search), instead of Featured → verified → newest.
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


-- ---------------------------------------------------------------------------
-- Farm of the week: the Home spotlight when no Sponsored spotlight is sold
-- (Phase C). Picked by an admin per county, or for all counties (county_code
-- null). Append-only: the newest row per county is the current pick, and a
-- row with farm_id null clears it.
-- ---------------------------------------------------------------------------
create table public.farm_of_week (
  id          bigint generated always as identity primary key,
  county_code smallint references public.counties (code),
  farm_id     uuid references public.farms (id) on delete cascade,
  chosen_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  chosen_at   timestamptz not null default now()
);
create index farm_of_week_county_idx on public.farm_of_week (county_code, chosen_at desc);

alter table public.farm_of_week enable row level security;
revoke all on public.farm_of_week from anon, authenticated;
grant select on public.farm_of_week to authenticated;
create policy "admins read farm of the week" on public.farm_of_week
  for select to authenticated using (public.has_role('admin'));

create or replace function public.admin_set_farm_of_week(p_county smallint, p_farm uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  if p_farm is not null and not exists (
       select 1 from public.farms f
       where f.id = p_farm and f.status = 'published' and f.verified_at is not null
         and (p_county is null or f.county_code = p_county)) then
    raise exception 'Farm of the week must be a published, verified farm in that county' using errcode = '22023';
  end if;
  insert into public.farm_of_week (county_code, farm_id) values (p_county, p_farm);
end;
$$;
revoke execute on function public.admin_set_farm_of_week(smallint, uuid) from public, anon;
grant execute on function public.admin_set_farm_of_week(smallint, uuid) to authenticated;

-- The current pick for a county (null = the all-counties Home). Only returns a
-- farm that is still published and verified.
create or replace function public.current_farm_of_week(p_county smallint default null)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select f.id from (
    select w.farm_id from public.farm_of_week w
    where w.county_code is not distinct from p_county
    order by w.chosen_at desc, w.id desc
    limit 1
  ) x
  join public.farms f on f.id = x.farm_id and f.status = 'published' and f.verified_at is not null;
$$;
grant execute on function public.current_farm_of_week(smallint) to anon, authenticated;
