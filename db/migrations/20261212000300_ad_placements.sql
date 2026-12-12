-- i12farm · Showing ads and their stats (12 Dec 2026, Ads phase part 3).
--
--   * Market: a product with a running Sponsored product ad, or from a
--     Sponsored farm, fills the labelled Sponsored slots (same quality floor as
--     before: a photo, a price, in stock, no open reports). market_listings()
--     now also returns the ad's id so the page can count views and taps.
--   * vet_spotlight(county): vet-service farms with a running Vet spotlight ad
--     in that county, for the top of the Vets tab.
--   * prices_banner(county): the running Prices banner for a county.
--   * ad_stats(farm): for each of the farm's ads, during its paid days: people
--     who saw it, taps, farm page views, calls and WhatsApp taps, paid orders.
-- Ad views and taps are ordinary events ('ad.seen', 'ad.tapped', property ad).

create index if not exists events_ad_idx on public.events ((properties ->> 'ad'), occurred_at)
  where name in ('ad.seen', 'ad.tapped');

-- The running ad (if any) that puts a listing in a Sponsored slot: its own
-- product ad first, else its farm's Sponsored farm ad.
create or replace function public.listing_ad(lid uuid, fid uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select x.id from public.farm_promotions x
  where x.status = 'active' and now() >= x.starts_at and now() < x.ends_at
    and ((x.placement = 'sponsored_product' and x.listing_id = lid)
         or (x.placement = 'sponsored_farm' and x.farm_id = fid))
  order by (x.placement = 'sponsored_product') desc, x.ends_at
  limit 1;
$$;
revoke execute on function public.listing_ad(uuid, uuid) from public;
grant execute on function public.listing_ad(uuid, uuid) to anon, authenticated;

-- Market: product ads join the Sponsored slots (return type grows by ad_id).
drop function public.market_listings(smallint, text[], public.listing_type, boolean, text, double precision, double precision, integer);
create or replace function public.market_listings(
  county_filter   smallint default null,
  category_filter text[]   default null,
  type_filter     public.listing_type default null,
  verified_only   boolean  default false,
  q               text     default null,
  near_lng        double precision default null,
  near_lat        double precision default null,
  max_rows        integer  default 500
)
returns table (
  id uuid, farm_id uuid, farm_slug text, farm_name text, farm_categories text[], county_code smallint, county_name text,
  place_name text, verified boolean, cover_path text, rating numeric, review_count integer,
  type public.listing_type, product_slug text, product_name_en text, product_name_sw text, category_slug text,
  title text, unit text, price_kes numeric, quantity numeric, created_at timestamptz,
  farm_score numeric, sponsored boolean, was_price numeric, trend numeric, county_median numeric,
  distance_km double precision, mine boolean, ad_id uuid
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  with base as (
    select l.id, l.farm_id, f.slug as farm_slug, f.name as farm_name, f.categories as farm_categories, f.county_code,
           c.name as county_name, f.place_name, f.verified_at is not null as verified, f.public_location,
           l.type, l.product_slug, p.name_en, p.name_sw, p.category_slug, l.title, l.unit, l.price_kes, l.quantity, l.created_at,
           f.owner_id, f.managed_by
    from public.listings l
    join public.farms f on f.id = l.farm_id and f.status = 'published'
    join public.counties c on c.code = f.county_code
    left join public.products p on p.slug = l.product_slug
    where l.status = 'active'
      and (county_filter is null or f.county_code = county_filter)
      and (type_filter is null or l.type = type_filter)
      and (not verified_only or f.verified_at is not null)
      and (category_filter is null
           or p.category_slug = any (category_filter)
           or (p.category_slug is null and f.categories && category_filter))
      and (coalesce(trim(q), '') = ''
           or public.search_fold(concat_ws(' ', l.title, p.name_en, p.name_sw, f.name, f.place_name, c.name))
              like '%' || public.search_fold(q) || '%')
  ),
  history as (
    -- Each price and how long it was in effect within the last 30 days.
    select h.listing_id, h.price_kes, h.observed_at,
           lag(h.price_kes) over (partition by h.listing_id order by h.observed_at, h.id) as prev_price,
           coalesce(lead(h.observed_at) over (partition by h.listing_id order by h.observed_at, h.id), now()) as until
    from public.price_history h
    where h.listing_id in (select b.id from base b)
  ),
  deals as (
    select b.id,
           (select max(x.price_kes) from (
              select hh.price_kes,
                     sum(extract(epoch from least(hh.until, now()) - greatest(hh.observed_at, now() - interval '30 days'))) as secs
              from history hh
              where hh.listing_id = b.id and hh.until > now() - interval '30 days' and hh.price_kes is not null
              group by hh.price_kes) x
            where x.secs >= 7 * 86400 and x.price_kes * 0.9 >= b.price_kes) as was_price,
           (select max(hh.observed_at) from history hh
             where hh.listing_id = b.id and hh.price_kes is distinct from hh.prev_price) as price_since
    from base b
    where b.price_kes is not null
  ),
  acts as (
    -- One view or cart add per device per day; the farm's own people don't count.
    select a.listing_id,
           sum(a.w) filter (where a.day > now() - interval '7 days') as week,
           sum(a.w) filter (where a.day <= now() - interval '7 days') as before,
           count(distinct a.who) filter (where a.day > now() - interval '7 days' and a.who is not null) as devices
    from (
      select distinct e.properties ->> 'listing' as listing_id, coalesce(e.user_id::text, e.anonymous_id) as who,
             date_trunc('day', e.occurred_at) as day,
             case e.name when 'listing.viewed' then 1 else 3 end as w, e.name
      from public.events e
      join base b on b.id::text = e.properties ->> 'listing'
      where e.name in ('listing.viewed', 'cart.item_added')
        and e.occurred_at > now() - interval '28 days'
        and (e.user_id is null or e.user_id is distinct from b.owner_id and e.user_id is distinct from b.managed_by)
      union all
      select oi.listing_id::text, o.buyer_id::text, date_trunc('day', o.paid_at), 8, 'order'
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      where oi.listing_id in (select b.id from base b) and o.paid_at > now() - interval '28 days'
    ) a
    group by a.listing_id
  ),
  market as (
    select l.product_slug, l.unit, f.county_code, l.farm_id, min(l.price_kes) as price_kes
    from public.listings l join public.farms f on f.id = l.farm_id
    where f.status = 'published' and l.status = 'active' and l.price_kes is not null
      and l.type in ('produce', 'livestock', 'input') and l.product_slug is not null
    group by l.product_slug, l.unit, f.county_code, l.farm_id
  ),
  medians as (
    select m.product_slug, m.unit, m.county_code, percentile_cont(0.5) within group (order by m.price_kes) as median_kes
    from market m
    group by m.product_slug, m.unit, m.county_code
    having count(*) >= 3
  )
  select b.id, b.farm_id, b.farm_slug, b.farm_name, b.farm_categories, b.county_code, b.county_name, b.place_name, b.verified,
         coalesce(
           (select lm.storage_path from public.listing_media lm
             where lm.listing_id = b.id order by lm.position, lm.created_at limit 1),
           (select m.storage_path from public.farm_media m
             where m.farm_id = b.farm_id and m.kind = 'photo' order by m.position, m.created_at limit 1)),
         r.avg_rating, r.n,
         b.type, b.product_slug, b.name_en, b.name_sw, b.category_slug, b.title, b.unit, b.price_kes, b.quantity, b.created_at,
         coalesce(s.score, 0),
         ad.id is not null
           and b.price_kes is not null
           and coalesce(b.quantity, 1) > 0
           and (exists (select 1 from public.farm_media m where m.farm_id = b.farm_id and m.kind = 'photo')
                or exists (select 1 from public.listing_media lm where lm.listing_id = b.id))
           and not exists (select 1 from public.farm_reports fr where fr.farm_id = b.farm_id and fr.resolved_at is null),
         case when d.price_since > now() - interval '14 days' then d.was_price end,
         case when coalesce(a.devices, 0) >= 3 and coalesce(a.week, 0) > 0
              then round((a.week / ((coalesce(a.before, 0) * 7.0 / 21.0) + 5))::numeric, 2) end,
         case when b.type in ('produce', 'livestock', 'input') then round(md.median_kes::numeric, 0) end,
         case when near_lng is null or near_lat is null or b.public_location is null then null
              else st_distance(b.public_location, st_setsrid(st_makepoint(near_lng, near_lat), 4326)::geography) / 1000.0 end,
         coalesce(b.owner_id = auth.uid() or b.managed_by = auth.uid(), false),
         ad.id
  from base b
  left join lateral (select public.listing_ad(b.id, b.farm_id) as id) ad on true
  left join public.farm_rank_scores(county_filter) s on s.farm_id = b.farm_id
  left join deals d on d.id = b.id
  left join acts a on a.listing_id = b.id::text
  left join medians md on md.product_slug = b.product_slug and md.unit = b.unit and md.county_code = b.county_code
  left join lateral (
    select round(avg(rv.rating)::numeric, 1) as avg_rating, count(*)::integer as n
    from public.reviews rv where rv.farm_id = b.farm_id
  ) r on true
  order by coalesce(s.score, 0) desc, b.created_at desc
  limit least(greatest(max_rows, 1), 1000);
$$;
grant execute on function public.market_listings(smallint, text[], public.listing_type, boolean, text, double precision, double precision, integer)
  to anon, authenticated;


-- ---------------------------------------------------------------------------
-- Vet spotlight: running ads in a county, vet-service farms that are published
-- and not under report. Order is shuffled so no paid vet always comes first.
-- ---------------------------------------------------------------------------
create or replace function public.vet_spotlight(p_county smallint)
returns table (ad_id uuid, farm_id uuid, slug text, name text, place_name text, county_name text,
               headline text, cover_path text, verified boolean)
language sql
stable
security definer
set search_path = public
as $$
  select x.id, f.id, f.slug, f.name, f.place_name, c.name, x.headline,
         (select m.storage_path from public.farm_media m
           where m.farm_id = f.id and m.kind = 'photo' order by m.position, m.created_at limit 1),
         f.verified_at is not null
  from public.farm_promotions x
  join public.farms f on f.id = x.farm_id and f.status = 'published' and 'vet-services' = any (f.categories)
  join public.counties c on c.code = f.county_code
  where x.placement = 'vet_spotlight' and x.status = 'active' and now() >= x.starts_at and now() < x.ends_at
    and x.county_code = p_county
    and not exists (select 1 from public.farm_reports fr where fr.farm_id = f.id and fr.resolved_at is null)
  order by random()
  limit 3;
$$;
grant execute on function public.vet_spotlight(smallint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Prices banner: one running banner for the county (shuffled when there are more).
-- ---------------------------------------------------------------------------
create or replace function public.prices_banner(p_county smallint)
returns table (ad_id uuid, farm_id uuid, slug text, name text, headline text, cover_path text, verified boolean)
language sql
stable
security definer
set search_path = public
as $$
  select x.id, f.id, f.slug, f.name, x.headline,
         (select m.storage_path from public.farm_media m
           where m.farm_id = f.id and m.kind = 'photo' order by m.position, m.created_at limit 1),
         f.verified_at is not null
  from public.farm_promotions x
  join public.farms f on f.id = x.farm_id and f.status = 'published'
  where x.placement = 'prices_banner' and x.status = 'active' and now() >= x.starts_at and now() < x.ends_at
    and x.county_code = p_county and x.headline is not null
    and not exists (select 1 from public.farm_reports fr where fr.farm_id = f.id and fr.resolved_at is null)
  order by random()
  limit 1;
$$;
grant execute on function public.prices_banner(smallint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Stats for the farm's managers (and admins): each ad that has run, counted
-- over its paid days. People = one device per day.
-- ---------------------------------------------------------------------------
create or replace function public.ad_stats(fid uuid)
returns table (ad_id uuid, seen integer, taps integer, farm_views integer, contacts integer, orders integer)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.can_manage_farm(fid) or public.has_role('admin')) then
    raise exception 'You do not manage this farm' using errcode = '42501';
  end if;
  return query
  select x.id,
         (select count(distinct (coalesce(e.user_id::text, e.anonymous_id), date_trunc('day', e.occurred_at)))::integer
            from public.events e
           where e.name = 'ad.seen' and e.properties ->> 'ad' = x.id::text),
         (select count(*)::integer from public.events e
           where e.name = 'ad.tapped' and e.properties ->> 'ad' = x.id::text),
         (select count(distinct (coalesce(e.user_id::text, e.anonymous_id), date_trunc('day', e.occurred_at)))::integer
            from public.events e
           where e.name = 'farm.viewed' and e.properties ->> 'farm' = fid::text
             and e.occurred_at >= x.starts_at and e.occurred_at < least(x.ends_at, now())),
         (select count(*)::integer from public.contact_events ce
           where ce.farm_id = fid and ce.created_at >= x.starts_at and ce.created_at < least(x.ends_at, now())),
         (select count(distinct o.id)::integer from public.orders o
           where o.farm_id = fid and o.paid_at >= x.starts_at and o.paid_at < least(x.ends_at, now())
             and (x.listing_id is null
                  or exists (select 1 from public.order_items oi where oi.order_id = o.id and oi.listing_id = x.listing_id)))
  from public.farm_promotions x
  where x.farm_id = fid and x.starts_at is not null and x.starts_at <= now() and x.status in ('active', 'expired');
end;
$$;
revoke execute on function public.ad_stats(uuid) from public, anon;
grant execute on function public.ad_stats(uuid) to authenticated;
