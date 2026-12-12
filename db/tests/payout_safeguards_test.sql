-- i12farm · Safeguards when a farm's payout number changes.
-- Runs after pesi_test.sql (scripts/test-db.sh). Uses Kanyadoto Poultry,
-- managed by the dev agent, with the dev farmer as owner for this test.

\set admin   '00000000-0000-4000-8000-0000000000ad'
\set farmer  '00000000-0000-4000-8000-0000000000f1'
\set agent   '00000000-0000-4000-8000-0000000000a1'
\set farm2   '10000000-0000-4000-8000-000000000002'

reset role;
select set_config('app.user_id', '', false);
update public.farms set owner_id = :'farmer' where id = :'farm2';
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_secret)
values (:'farmer', 'https://push.example/payout-test', repeat('k', 60), repeat('s', 16));
delete from public.farm_payout_accounts where farm_id = :'farm2';

-- First destination: nothing to protect yet, so no hold.
select public.set_farm_payout_account(:'agent', :'farm2', 'M', '0711000001', null, null, null, 'AKINYI O');
do $$ begin
  if (select hold_until from public.farm_payout_accounts where farm_id = '10000000-0000-4000-8000-000000000002') is not null then
    raise exception 'FAIL: the first payout number was put on hold';
  end if;
  raise notice 'ok  the first payout number is not held';
end $$;

-- A fresh name check of the same number is not a change.
select public.set_farm_payout_account(:'agent', :'farm2', 'M', '0711 000 001', null, null, null, 'AKINYI O');
do $$ begin
  if (select hold_until from public.farm_payout_accounts where farm_id = '10000000-0000-4000-8000-000000000002') is not null then
    raise exception 'FAIL: saving the same number again put payouts on hold';
  end if;
  raise notice 'ok  saving the same number again changes nothing';
end $$;

-- The agent points the money somewhere else.
select public.set_farm_payout_account(:'agent', :'farm2', 'M', '0722000002', null, null, null, 'SOMEONE ELSE');
do $$
declare
  a public.farm_payout_accounts;
begin
  select * into a from public.farm_payout_accounts where farm_id = '10000000-0000-4000-8000-000000000002';
  if a.hold_until is null or a.hold_until < now() + interval '47 hours' or a.hold_until > now() + interval '49 hours' then
    raise exception 'FAIL: changing the payout number did not hold payouts for 48 hours (%)', a.hold_until;
  end if;
  if a.previous ->> 'mobile' <> '254711000001' then
    raise exception 'FAIL: the previous number was not kept: %', a.previous;
  end if;
  if not exists (select 1 from public.push_outbox where user_id = '00000000-0000-4000-8000-0000000000f1'
                  and template = 'payoutAccountChanged' and topic = 'payouts') then
    raise exception 'FAIL: the farm owner was not notified';
  end if;
  if exists (select 1 from public.push_outbox where user_id = '00000000-0000-4000-8000-0000000000a1'
              and template = 'payoutAccountChanged') then
    raise exception 'FAIL: the person who made the change was notified about it';
  end if;
  if not exists (select 1 from auth.audit_log where action = 'payout_account.changed'
                  and details ->> 'farm' = '10000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: the change is not in the audit log';
  end if;
  raise notice 'ok  a changed payout number holds payouts 48 h, keeps the old number, tells the owner, is logged';
end $$;

-- Money due, then an admin tries to pay it out during the hold.
insert into public.ledger_entries (farm_id, kind, amount_kes, reference) values (:'farm2', 'payout_due', 500, 'hold test');

set role authenticated;
select set_config('app.user_id', :'agent', false);
do $$ begin
  perform public.admin_release_payout_hold('10000000-0000-4000-8000-000000000002');
  raise exception 'FAIL: an agent lifted a payout hold';
exception when insufficient_privilege then
  raise notice 'ok  only admins lift a payout hold';
end $$;

select set_config('app.user_id', :'admin', false);
do $$ begin
  perform public.admin_create_payout_batch(jsonb_build_array(jsonb_build_object(
    'kind', 'payout', 'farm_id', '10000000-0000-4000-8000-000000000002', 'amount', 100, 'channel', 'M',
    'validated_name', 'SOMEONE ELSE', 'reference', 'I12D' || repeat('c', 24))));
  raise exception 'FAIL: a payout was prepared during the hold';
exception when object_not_in_prerequisite_state then
  raise notice 'ok  no payout is prepared while the hold lasts';
end $$;

select public.admin_release_payout_hold(:'farm2');
reset role;
do $$ begin
  if not exists (select 1 from auth.audit_log where action = 'payout_account.hold_released'
                  and details ->> 'farm' = '10000000-0000-4000-8000-000000000002') then
    raise exception 'FAIL: lifting the hold was not logged';
  end if;
end $$;
set role authenticated;
do $$
declare
  b public.payout_batches;
begin
  b := public.admin_create_payout_batch(jsonb_build_array(jsonb_build_object(
    'kind', 'payout', 'farm_id', '10000000-0000-4000-8000-000000000002', 'amount', 100, 'channel', 'M',
    'validated_name', 'SOMEONE ELSE', 'reference', 'I12D' || repeat('d', 24))), 'hold test');
  perform set_config('test.holdbatch', b.id::text, false);
  raise notice 'ok  after an admin lifts the hold (logged), the payout can be prepared';
end $$;

-- The number changes again after the batch was prepared: approval is refused.
reset role;
select pg_sleep(0.01);
select public.set_farm_payout_account(:'agent', :'farm2', 'M', '0733000003', null, null, null, 'THIRD PERSON');
update public.farm_payout_accounts set hold_until = null where farm_id = :'farm2';
set role authenticated;
select set_config('app.user_id', :'admin', false);
do $$ begin
  perform public.admin_approve_payout_batch(current_setting('test.holdbatch')::uuid);
  raise exception 'FAIL: a batch prepared for an old payout number was approved';
exception when object_not_in_prerequisite_state then
  raise notice 'ok  a batch line made before the number changed can''t be approved';
end $$;

select public.admin_cancel_payout_batch(current_setting('test.holdbatch')::uuid);

reset role;
select set_config('app.user_id', '', false);
delete from public.push_subscriptions where endpoint = 'https://push.example/payout-test';
update public.farms set owner_id = null where id = :'farm2';
\echo ' payout safeguard tests passed'
