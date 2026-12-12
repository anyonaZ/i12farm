-- i12farm · Retention tests (Dec 2026): run_retention() strips ids from old
-- usage records and deletes old security records, and leaves recent ones.
-- Runs after the seed (scripts/test-db.sh).

reset role;
select set_config('app.user_id', '', false);

alter table public.events disable trigger events_before_insert;
insert into public.events (name, user_id, anonymous_id, session_id, received_at, occurred_at) values
  ('page.view', '00000000-0000-4000-8000-0000000000f1', 'dev-old', 's-old', now() - interval '800 days', now() - interval '800 days'),
  ('page.view', '00000000-0000-4000-8000-0000000000f1', 'dev-new', 's-new', now() - interval '10 days', now() - interval '10 days');
alter table public.events enable trigger events_before_insert;

insert into auth.sign_in_attempts (identifier, method, success, ip, at) values
  ('+254700000999', 'password', false, '10.0.0.1', now() - interval '400 days'),
  ('+254700000999', 'password', false, '10.0.0.1', now() - interval '1 day');
insert into auth.signup_networks (ip_hash, at) values
  (repeat('a', 64), now() - interval '40 days'),
  (repeat('b', 64), now() - interval '1 day');
insert into auth.sessions (user_id, token_hash, method, created_at, expires_at, ip) values
  ('00000000-0000-4000-8000-0000000000f1', '\x0101', 'password', now() - interval '500 days', now() - interval '470 days', '10.0.0.1'),
  ('00000000-0000-4000-8000-0000000000f1', '\x0202', 'password', now() - interval '1 day', now() + interval '29 days', '10.0.0.1');

insert into public.service_requests (id, contact_phone, contact_name, county_code, animal, description, status, created_at, closed_at)
select '30000000-0000-4000-8000-0000000000a1', '254711111111', 'Old Requester', 47, slug, 'Cow is sick', 'expired',
       now() - interval '900 days', now() - interval '800 days'
  from public.farm_categories limit 1;
insert into public.service_requests (id, contact_phone, contact_name, county_code, animal, description, status, created_at, closed_at)
select '30000000-0000-4000-8000-0000000000a2', '254722222222', 'New Requester', 47, slug, 'Goat limping', 'expired',
       now() - interval '20 days', now() - interval '10 days'
  from public.farm_categories limit 1;

select public.run_retention();

do $$
begin
  if exists (select 1 from public.events where anonymous_id = 'dev-old' or session_id = 's-old') then
    raise exception 'FAIL: an old usage event kept its device or session id';
  end if;
  if not exists (select 1 from public.events where anonymous_id = 'dev-new' and user_id is not null) then
    raise exception 'FAIL: a recent usage event lost its ids';
  end if;
  raise notice 'ok  usage events lose their ids after two years, recent ones keep them';

  if exists (select 1 from auth.sign_in_attempts where identifier = '+254700000999' and at < now() - interval '365 days') then
    raise exception 'FAIL: an old sign-in attempt was kept';
  end if;
  if not exists (select 1 from auth.sign_in_attempts where identifier = '+254700000999') then
    raise exception 'FAIL: a recent sign-in attempt was deleted';
  end if;
  raise notice 'ok  sign-in attempts are deleted after a year';

  if exists (select 1 from auth.signup_networks where ip_hash = repeat('a', 64)) or
     not exists (select 1 from auth.signup_networks where ip_hash = repeat('b', 64)) then
    raise exception 'FAIL: sign-up network hashes not trimmed to 30 days';
  end if;
  raise notice 'ok  sign-up network hashes are deleted after 30 days';

  if exists (select 1 from auth.sessions where token_hash = '\x0101') or
     not exists (select 1 from auth.sessions where token_hash = '\x0202') then
    raise exception 'FAIL: ended sessions not trimmed to a year';
  end if;
  raise notice 'ok  ended sign-in sessions are deleted after a year';

  if exists (select 1 from public.service_requests where contact_name = 'Old Requester' or contact_phone = '254711111111') or
     not exists (select 1 from public.service_requests where contact_name = 'New Requester') then
    raise exception 'FAIL: closed vet requests not anonymised after two years';
  end if;
  raise notice 'ok  closed vet requests lose names and phones after two years';
end $$;

-- Only the nightly job (database owner) may run it.
set role authenticated;
do $$
begin
  begin
    perform public.run_retention();
    raise exception 'FAIL: a signed-in user ran run_retention()';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  only the nightly job runs retention';
end $$;
reset role;
select 'retention tests passed';
