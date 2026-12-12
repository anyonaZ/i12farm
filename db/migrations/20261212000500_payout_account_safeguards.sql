-- i12farm · Safeguards when a farm's payout number changes (review, Dec 2026).
--
-- Field agents manage most farms and could point a farm's money at another
-- number. Pesi's name check at payout time is a help, not a gate. Now:
--   * changing an existing payout destination puts the farm's payouts on hold
--     for payout_change_hold_hours (default 48), so the farmer has time to notice;
--   * the farm's owner and managing agent (other than whoever made the change)
--     get a push notification (the app also emails them);
--   * a payout line can't be added to a batch, or approved, while the hold
--     lasts, or if the destination changed after the line was prepared;
--   * an admin can lift the hold early after calling the farmer (logged).
-- Setting the first payout destination is not held: there is nothing to steal yet.

alter table public.farm_payout_accounts add column if not exists hold_until timestamptz;
alter table public.farm_payout_accounts add column if not exists previous jsonb;

insert into public.platform_settings (key, value, note) values
  ('payout_change_hold_hours', '48'::jsonb,
   'Hours a farm''s payouts wait after its payout number changes, so the farmer can spot a change they didn''t make.')
on conflict (key) do nothing;

create or replace function public.set_farm_payout_account(
  p_actor uuid, p_farm uuid, p_channel text, p_mobile text, p_bank_code text,
  p_account text, p_business text, p_registered_name text
)
returns public.farm_payout_accounts
language plpgsql
security definer
set search_path = public
as $$
declare
  row     public.farm_payout_accounts;
  prev    public.farm_payout_accounts;
  moved   boolean;
  hours   integer := coalesce((select (value #>> '{}')::integer from public.platform_settings where key = 'payout_change_hold_hours'), 48);
  who     uuid;
  fname   text;
begin
  if not exists (select 1 from public.farms f where f.id = p_farm and (f.owner_id = p_actor or f.managed_by = p_actor))
     and not exists (select 1 from public.profiles p where p.id = p_actor and 'admin' = any (p.roles)) then
    raise exception 'Only the farm''s managers can set where its money goes' using errcode = '42501';
  end if;
  select * into prev from public.farm_payout_accounts a where a.farm_id = p_farm for update;

  insert into public.farm_payout_accounts as a
    (farm_id, channel, mobile, bank_code, account_number, business_number, registered_name, checked_at, updated_by, updated_at)
  values (p_farm, p_channel, case when p_channel = 'M' then public.normalise_ke_phone(p_mobile) end,
          case when p_channel = 'B' then p_bank_code end,
          case when p_channel in ('B', 'PAYBILL') then nullif(trim(p_account), '') end,
          case when p_channel in ('PAYBILL', 'TILL') then nullif(trim(p_business), '') end,
          nullif(trim(p_registered_name), ''), case when nullif(trim(p_registered_name), '') is not null then now() end,
          p_actor, now())
  on conflict (farm_id) do update set
    channel = excluded.channel, mobile = excluded.mobile, bank_code = excluded.bank_code,
    account_number = excluded.account_number, business_number = excluded.business_number,
    registered_name = excluded.registered_name, checked_at = excluded.checked_at,
    updated_by = excluded.updated_by, updated_at = now()
  returning * into row;

  -- Where the money goes changed (not just a fresh name check of the same number).
  moved := prev.farm_id is not null and (
    prev.channel is distinct from row.channel or prev.mobile is distinct from row.mobile
    or prev.bank_code is distinct from row.bank_code or prev.account_number is distinct from row.account_number
    or prev.business_number is distinct from row.business_number);

  if moved then
    update public.farm_payout_accounts a
       set hold_until = now() + make_interval(hours => greatest(hours, 0)),
           previous = jsonb_build_object('channel', prev.channel, 'mobile', prev.mobile, 'bank_code', prev.bank_code,
                                         'account_number', prev.account_number, 'business_number', prev.business_number,
                                         'registered_name', prev.registered_name, 'changed_by', p_actor, 'changed_at', now())
     where a.farm_id = p_farm
    returning * into row;
    select name into fname from public.farms where id = p_farm;
    for who in select public.farm_people(p_farm) loop
      if who <> p_actor then
        perform public.queue_push(who, 'payouts', 'payoutAccountChanged', jsonb_build_object('farm', fname),
                                  '/my-farm/' || p_farm || '/payouts', 'payout-account:' || p_farm);
      end if;
    end loop;
    insert into auth.audit_log (actor_id, target_id, action, details)
    values (p_actor, (select owner_id from public.farms where id = p_farm), 'payout_account.changed',
            jsonb_build_object('farm', p_farm, 'channel', row.channel, 'hold_until', row.hold_until));
  end if;

  insert into public.farm_payout_account_history (farm_id, details, changed_by)
  values (p_farm, to_jsonb(row) - 'farm_id' - 'previous', p_actor);
  return row;
end;
$$;
revoke execute on function public.set_farm_payout_account(uuid, uuid, text, text, text, text, text, text) from public, anon, authenticated;

-- Admin: lift a hold early, after confirming the change with the farmer.
create or replace function public.admin_release_payout_hold(p_farm uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_admin();
  update public.farm_payout_accounts a set hold_until = null where a.farm_id = p_farm and a.hold_until is not null;
  if found then
    insert into auth.audit_log (actor_id, action, details)
    values (auth.uid(), 'payout_account.hold_released', jsonb_build_object('farm', p_farm));
  end if;
end;
$$;
revoke execute on function public.admin_release_payout_hold(uuid) from public, anon;
grant execute on function public.admin_release_payout_hold(uuid) to authenticated;

-- The gate: payout lines wait while a hold lasts, and a line prepared for an
-- old destination can't be sent.
create or replace function public.disbursements_payout_hold()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  acct public.farm_payout_accounts;
begin
  if new.kind <> 'payout' then
    return new;
  end if;
  if tg_op = 'UPDATE' and not (old.status = 'queued' and new.status = 'requested') then
    return new;
  end if;
  select * into acct from public.farm_payout_accounts a where a.farm_id = new.farm_id;
  if acct.hold_until is not null and acct.hold_until > now() then
    raise exception 'Payouts to % are on hold until % because its payout number changed. Confirm with the farmer, then lift the hold or wait.',
      (select name from public.farms where id = new.farm_id), to_char(acct.hold_until at time zone 'Africa/Nairobi', 'DD Mon HH24:MI')
      using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' and acct.updated_at > old.requested_at then
    raise exception 'The payout number for % changed after this batch was prepared. Remove the line and prepare it again.',
      (select name from public.farms where id = new.farm_id)
      using errcode = '55000';
  end if;
  return new;
end;
$$;

drop trigger if exists disbursements_payout_hold on public.disbursements;
create trigger disbursements_payout_hold
  before insert or update of status on public.disbursements
  for each row execute function public.disbursements_payout_hold();
