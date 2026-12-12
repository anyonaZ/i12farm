-- i12farm · Self-serve ads (12 Dec 2026, roadmap step 7 / Phase C of the
-- Home & Market plan).
--
-- farm_promotions (today's paid "Sponsored farm" plan) grows into ads with a
-- placement:
--   sponsored_farm     Sponsored farm on the homepage list, map and search (as before)
--   sponsored_product  one product in the Market's Sponsored slots
--   vet_spotlight      a vet-service farm at the top of the Vets tab
--   prices_banner      a banner on /prices for one county
-- Each ad has a county (slots are counted per county and placement), a number
-- of weeks and a weekly price from Admin → Settings. Verified farms get a
-- discount. Paying never changes the organic farm score.
--
-- Flow: the farm asks for an ad → an admin reviews it (approve or refuse with
-- a reason) → the farm pays by M-Pesa through Pesi → the ad runs from the first
-- moment a slot is free. Reviewing before payment means a refused ad never
-- needs a refund. Admins can switch review off (ads_require_review).
--
-- Older rows are Sponsored farm plans in the farm's own county, already approved.

-- ---------------------------------------------------------------------------
-- Settings (every price is a placeholder until Zacc sets real ones)
-- ---------------------------------------------------------------------------
insert into public.platform_settings (key, value, note) values
  ('ad_placements',
   '{"sponsored_farm":    {"slots": 6,  "week": [300, 200]},
     "sponsored_product": {"slots": 12, "week": [150, 100]},
     "vet_spotlight":     {"slots": 2,  "week": [300, 200]},
     "prices_banner":     {"slots": 1,  "week": [1500, 1000]}}'::jsonb,
   'Ad slots per county and weekly price in KES: [busy counties, other counties]. Placeholder prices.'),
  ('ad_busy_counties', '[47, 22]'::jsonb, 'Counties charged the higher ad price (Nairobi, Kiambu).'),
  ('ad_verified_discount_pct', '25'::jsonb, 'Percent off ads for verified farms.'),
  ('ads_require_review', 'true'::jsonb, 'An admin approves each ad before the farm can pay for it.')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Ads on farm_promotions
-- ---------------------------------------------------------------------------
alter table public.farm_promotions
  add column placement    text not null default 'sponsored_farm'
                          check (placement in ('sponsored_farm', 'sponsored_product', 'vet_spotlight', 'prices_banner')),
  add column county_code  smallint references public.counties (code),
  add column listing_id   uuid references public.listings (id) on delete set null,
  add column headline     text check (headline is null or char_length(headline) between 3 and 80),
  add column reviewed_by  uuid references public.profiles (id) on delete set null,
  add column reviewed_at  timestamptz,
  add column review_note  text check (review_note is null or char_length(review_note) <= 300);

alter table public.farm_promotions drop constraint farm_promotions_status_check;
alter table public.farm_promotions add constraint farm_promotions_status_check
  check (status in ('awaiting_review', 'refused', 'awaiting_payment', 'active', 'expired', 'cancelled'));

update public.farm_promotions p set county_code = f.county_code
  from public.farms f where f.id = p.farm_id and p.county_code is null;

create index farm_promotions_slots_idx on public.farm_promotions (placement, county_code, status, ends_at);
create index farm_promotions_review_idx on public.farm_promotions (created_at) where status = 'awaiting_review';

-- Plain setting readers.
create or replace function public.setting_json(k text, fallback jsonb)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select s.value from public.platform_settings s where s.key = k), fallback);
$$;
revoke execute on function public.setting_json(text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Slots: the first moment from `after` when the placement has a free slot in
-- the county. Running ads hold a slot until they end.
-- ---------------------------------------------------------------------------
create or replace function public.ad_slot_start(p_placement text, p_county smallint, after timestamptz, skip uuid default null)
returns timestamptz
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  slots integer := coalesce((public.setting_json('ad_placements', '{}') -> p_placement ->> 'slots')::integer, 1);
  ends  timestamptz[];
  n     integer;
begin
  select array_agg(x.ends_at order by x.ends_at) into ends
  from public.farm_promotions x
  where x.status = 'active' and x.placement = p_placement and x.county_code = p_county
    and x.ends_at > after and x.starts_at <= after and x.id is distinct from skip;
  n := coalesce(array_length(ends, 1), 0);
  if n < greatest(slots, 1) then
    return after;
  end if;
  return ends[n - greatest(slots, 1) + 1];
end;
$$;
revoke execute on function public.ad_slot_start(text, smallint, timestamptz, uuid) from public, anon;
grant execute on function public.ad_slot_start(text, smallint, timestamptz, uuid) to authenticated;

-- When an ad becomes active (payment received), it starts once the farm's own
-- earlier ad for the same thing has ended and a slot is free.
create or replace function public.farm_promotions_schedule()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base timestamptz;
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    select greatest(now(), coalesce(max(x.ends_at), now())) into base
    from public.farm_promotions x
    where x.farm_id = new.farm_id and x.status = 'active' and x.id <> new.id
      and x.placement = new.placement and x.listing_id is not distinct from new.listing_id
      and x.county_code is not distinct from new.county_code;
    new.starts_at := public.ad_slot_start(new.placement, new.county_code, base, new.id);
    new.ends_at := new.starts_at + make_interval(days => new.days);
  end if;
  return new;
end;
$$;
create trigger farm_promotions_schedule
  before update of status on public.farm_promotions
  for each row execute function public.farm_promotions_schedule();

-- Sponsored farm = the sponsored_farm placement only.
create or replace function public.farm_featured(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.farm_promotions p
    where p.farm_id = fid and p.placement = 'sponsored_farm' and p.status = 'active'
      and now() >= p.starts_at and now() < p.ends_at
  );
$$;

-- ---------------------------------------------------------------------------
-- Price quote
-- ---------------------------------------------------------------------------
create or replace function public.ad_quote(fid uuid, p_placement text, p_county smallint, weeks integer)
returns table (week_kes integer, amount_kes integer, discount_pct integer, slots integer, next_start timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  conf    jsonb := public.setting_json('ad_placements', '{}') -> p_placement;
  busy    boolean;
  pct     integer := 0;
begin
  if conf is null then
    raise exception 'Unknown ad placement' using errcode = '22023';
  end if;
  if weeks not between 1 and 8 then
    raise exception 'Choose 1 to 8 weeks' using errcode = '22023';
  end if;
  busy := public.setting_json('ad_busy_counties', '[]') @> to_jsonb(p_county);
  week_kes := (conf -> 'week' ->> case when busy then 0 else 1 end)::integer;
  if exists (select 1 from public.farms f where f.id = fid and f.verified_at is not null) then
    pct := coalesce((public.setting_json('ad_verified_discount_pct', '0') #>> '{}')::integer, 0);
  end if;
  discount_pct := pct;
  amount_kes := greatest(1, round(week_kes * weeks * (100 - pct) / 100.0)::integer);
  slots := coalesce((conf ->> 'slots')::integer, 1);
  next_start := public.ad_slot_start(p_placement, p_county, now());
  return next;
end;
$$;
revoke execute on function public.ad_quote(uuid, text, smallint, integer) from public, anon;
grant execute on function public.ad_quote(uuid, text, smallint, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Ask for an ad (farm managers)
-- ---------------------------------------------------------------------------
create or replace function public.request_ad(
  fid uuid, p_placement text, p_weeks integer,
  p_listing uuid default null, p_county smallint default null, p_headline text default null
)
returns table (id uuid, amount_kes integer, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  f       public.farms;
  county  smallint;
  q       record;
  st      text;
  pid     uuid;
  head    text := nullif(trim(p_headline), '');
begin
  if not public.can_manage_farm(fid) then
    raise exception 'You do not manage this farm' using errcode = '42501';
  end if;
  select * into f from public.farms x where x.id = fid;
  if f.status <> 'published' then
    raise exception 'Only published farms can advertise' using errcode = '22023';
  end if;
  if (select count(*) from public.farm_promotions x
       where x.farm_id = fid and x.status in ('awaiting_review', 'awaiting_payment')) >= 3 then
    raise exception 'This farm already has 3 ads waiting for review or payment' using errcode = '22023';
  end if;

  -- Ads run in the farm's own county, except the Prices banner, which picks one.
  county := case when p_placement = 'prices_banner' then coalesce(p_county, f.county_code) else f.county_code end;
  if not exists (select 1 from public.counties c where c.code = county) then
    raise exception 'Unknown county' using errcode = '22023';
  end if;

  if p_placement = 'sponsored_product' then
    if p_listing is null or not exists (
         select 1 from public.listings l
         where l.id = p_listing and l.farm_id = fid and l.status = 'active' and l.price_kes is not null) then
      raise exception 'Choose one of this farm''s products that is on sale with a price' using errcode = '22023';
    end if;
  elsif p_listing is not null then
    raise exception 'Only product ads name a product' using errcode = '22023';
  end if;
  if p_placement = 'vet_spotlight' and not ('vet-services' = any (f.categories)) then
    raise exception 'The vet spotlight is for farms offering vet services' using errcode = '22023';
  end if;
  if p_placement = 'prices_banner' and head is null then
    raise exception 'Write the banner text' using errcode = '22023';
  end if;
  if head is not null and char_length(head) not between 3 and 80 then
    raise exception 'Keep the ad text between 3 and 80 characters' using errcode = '22023';
  end if;

  select * into q from public.ad_quote(fid, p_placement, county, p_weeks);
  st := case when coalesce((public.setting_json('ads_require_review', 'true') #>> '{}')::boolean, true)
             then 'awaiting_review' else 'awaiting_payment' end;

  insert into public.farm_promotions (farm_id, days, amount_kes, status, requested_by, placement, county_code, listing_id, headline)
  values (fid, p_weeks * 7, q.amount_kes, st, auth.uid(), p_placement, county, p_listing, head)
  returning farm_promotions.id into pid;
  return query select pid, q.amount_kes, st;
end;
$$;
revoke execute on function public.request_ad(uuid, text, integer, uuid, smallint, text) from public, anon;
grant execute on function public.request_ad(uuid, text, integer, uuid, smallint, text) to authenticated;

-- A farm can withdraw an ad it has not paid for.
create or replace function public.cancel_ad(pid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.farm_promotions x set status = 'cancelled'
   where x.id = pid and x.status in ('awaiting_review', 'awaiting_payment') and public.can_manage_farm(x.farm_id);
  if not found then
    raise exception 'This ad can no longer be withdrawn' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.cancel_ad(uuid) from public, anon;
grant execute on function public.cancel_ad(uuid) to authenticated;

-- request_promotion() (the old plan picker, no review) stays for the tests and
-- old clients; the app now uses request_ad(). Its rows get the farm's county.
create or replace function public.farm_promotions_default_county()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.county_code is null then
    select f.county_code into new.county_code from public.farms f where f.id = new.farm_id;
  end if;
  return new;
end;
$$;
create trigger farm_promotions_default_county
  before insert on public.farm_promotions
  for each row execute function public.farm_promotions_default_county();

-- ---------------------------------------------------------------------------
-- Review (admins)
-- ---------------------------------------------------------------------------
create or replace function public.admin_review_ad(pid uuid, approve boolean, note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  p   public.farm_promotions;
  who uuid;
begin
  perform public.require_admin();
  select * into p from public.farm_promotions x where x.id = pid for update;
  if not found or p.status <> 'awaiting_review' then
    raise exception 'This ad is not waiting for review' using errcode = '22023';
  end if;
  if not approve and coalesce(trim(note), '') = '' then
    raise exception 'Say why the ad is refused, so the farm can fix it' using errcode = '22023';
  end if;
  update public.farm_promotions x
     set status = case when approve then 'awaiting_payment' else 'refused' end,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(note), '')
   where x.id = pid;
  for who in select public.farm_people(p.farm_id) loop
    -- Ad news goes with money news (the "Payouts and ads" switch).
    perform public.queue_push(who, 'payouts', case when approve then 'adApproved' else 'adRefused' end,
      jsonb_build_object('amount', p.amount_kes::text), '/my-farm/promote/' || p.farm_id, 'ad-' || p.id);
  end loop;
end;
$$;
revoke execute on function public.admin_review_ad(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_ad(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Admin settings: check the ad settings too (adds to the 3 Dec version)
-- ---------------------------------------------------------------------------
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
  if k = 'ad_placements' then
    if jsonb_typeof(v) <> 'object' then
      raise exception 'Ad placements must be an object' using errcode = '22023';
    end if;
    foreach part in array array['sponsored_farm', 'sponsored_product', 'vet_spotlight', 'prices_banner'] loop
      if coalesce(jsonb_typeof(v -> part -> 'slots'), '') <> 'number'
         or (v -> part ->> 'slots')::numeric not between 0 and 50
         or coalesce(jsonb_typeof(v -> part -> 'week'), '') <> 'array'
         or jsonb_array_length(v -> part -> 'week') <> 2
         or exists (select 1 from jsonb_array_elements(v -> part -> 'week') w
                    where jsonb_typeof(w) <> 'number' or (w #>> '{}')::numeric not between 1 and 100000) then
        raise exception 'Ad placement % needs 0–50 slots and two weekly prices of 1–100,000 KES', part using errcode = '22023';
      end if;
    end loop;
  end if;
  if k = 'ad_busy_counties' and (jsonb_typeof(v) <> 'array'
       or exists (select 1 from jsonb_array_elements(v) c
                  where jsonb_typeof(c) <> 'number'
                     or not exists (select 1 from public.counties x where x.code = (c #>> '{}')::numeric))) then
    raise exception 'Busy counties must be a list of county codes' using errcode = '22023';
  end if;
  if k = 'ad_verified_discount_pct' and (jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric not between 0 and 90) then
    raise exception 'The verified discount must be 0 to 90%%' using errcode = '22023';
  end if;
  if k = 'ads_require_review' and jsonb_typeof(v) <> 'boolean' then
    raise exception 'Review must be on or off' using errcode = '22023';
  end if;
  insert into public.platform_settings (key, value, updated_by) values (k, v, auth.uid())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
end;
$$;
revoke execute on function public.admin_set_setting(text, jsonb) from public, anon;

-- ---------------------------------------------------------------------------
-- Upkeep: an approved ad gets 3 days to be paid (same as before otherwise)
-- ---------------------------------------------------------------------------
create or replace function public.run_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  days     integer := public.setting_int('auto_complete_days', 3);
  hours    integer := public.setting_int('unpaid_cancel_hours', 48);
  vet_h    integer := public.setting_int('vet_request_hours', 48);
  drop_h   integer := public.setting_int('paid_decline_hours', 36);
  remind_h integer := public.setting_int('paid_reminder_hours', 6);
  keep_d   integer := public.setting_int('search_log_days', 180);
  r        record;
  who      uuid;
  done     integer := 0;
  dropped  integer := 0;
  expired  integer := 0;
  ended    integer := 0;
  vets     integer := 0;
  declined integer := 0;
  pruned   integer := 0;
  reminded integer := 0;
begin
  for r in
    select o.id from public.orders o
    where o.status = 'ready'
      and (select max(h.at) from public.order_status_history h where h.order_id = o.id and h.to_status = 'ready')
          < now() - make_interval(days => days)
    for update skip locked
  loop
    perform public.apply_order_status(r.id, 'completed', format('Completed automatically %s days after it was ready', days), null);
    done := done + 1;
  end loop;

  for r in
    select o.id from public.orders o
    where o.status = 'awaiting_payment'
      and o.created_at < now() - make_interval(hours => hours)
      and not exists (select 1 from public.payments p
                       where p.order_id = o.id and p.status = 'requested' and p.requested_at > now() - interval '10 minutes')
    for update skip locked
  loop
    perform public.apply_order_status(r.id, 'cancelled', format('Not paid within %s hours', hours), null);
    dropped := dropped + 1;
  end loop;

  for r in
    select o.id, o.farm_id, o.number from public.orders o
    where o.status = 'paid' and o.farm_reminded_at is null
      and o.paid_at < now() - make_interval(hours => remind_h) and o.paid_at > now() - make_interval(hours => drop_h)
    for update skip locked
  loop
    for who in select public.farm_people(r.farm_id) loop
      perform public.queue_push(who, 'orders', 'orderWaiting', jsonb_build_object('number', r.number), '/orders/' || r.number);
    end loop;
    update public.orders set farm_reminded_at = now() where id = r.id;
    reminded := reminded + 1;
  end loop;

  for r in
    select o.id from public.orders o
    where o.status = 'paid' and o.paid_at < now() - make_interval(hours => drop_h)
    for update skip locked
  loop
    perform public.apply_order_status(r.id, 'declined', format('The farm did not answer within %s hours', drop_h), null);
    declined := declined + 1;
  end loop;

  update public.payments p
     set status = 'expired', result_desc = 'No answer from M-Pesa', completed_at = now()
   where p.status = 'requested' and p.requested_at < now() - interval '1 hour';
  get diagnostics expired = row_count;

  update public.farm_promotions x set status = 'expired' where x.status = 'active' and x.ends_at <= now();
  get diagnostics ended = row_count;
  -- Unpaid ads lapse: 1 day after asking, or 3 days after an admin approved them.
  update public.farm_promotions x set status = 'cancelled'
   where x.status = 'awaiting_payment'
     and case when x.reviewed_at is null then x.created_at < now() - interval '1 day'
              else x.reviewed_at < now() - interval '3 days' end;

  perform set_config('i12farm.via', 'system', true);
  update public.service_requests s set status = 'expired', closed_at = now()
   where s.status = 'open' and s.created_at < now() - make_interval(hours => vet_h);
  get diagnostics vets = row_count;

  delete from public.search_log l where l.searched_at < now() - make_interval(days => keep_d);
  get diagnostics pruned = row_count;
  delete from public.push_outbox o where o.created_at < now() - interval '30 days';

  return jsonb_build_object('auto_completed', done, 'unpaid_cancelled', dropped, 'farms_reminded', reminded,
                            'unanswered_declined', declined, 'payments_expired', expired, 'promotions_ended', ended,
                            'vet_requests_expired', vets, 'search_log_pruned', pruned, 'ran_at', now());
end;
$$;
revoke execute on function public.run_maintenance() from public, anon, authenticated;
