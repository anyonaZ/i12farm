-- i12farm · Data retention (Dec 2026). The privacy notice and data protection
-- policy promise how long security and usage records are kept; this makes the
-- nightly job keep those promises. Periods are platform settings so an admin
-- (or a lawyer's advice) can change them without a migration.
--
--   events_identity_days      730  usage events lose user and device ids (counts stay)
--   contact_events_identity_days 730  same for call/WhatsApp tap records
--   sessions_keep_days        365  ended sign-in sessions (with IP and browser) deleted
--   sign_in_attempts_days     365  sign-in attempts (with IP) deleted
--   signup_networks_days       30  hashed sign-up network addresses deleted
--   closed_requests_days      730  closed vet requests and resolved farm reports lose names, phones and notes
--   audit_log_days           1825  staff action log entries deleted

insert into public.platform_settings (key, value, note) values
  ('events_identity_days',          '730', 'Days before app-usage events lose the user and device id (privacy notice).'),
  ('contact_events_identity_days',  '730', 'Days before call/WhatsApp tap records lose the user and device id (privacy notice).'),
  ('sessions_keep_days',            '365', 'Days an ended sign-in session (IP address, browser) is kept (privacy notice).'),
  ('sign_in_attempts_days',         '365', 'Days a sign-in attempt record (IP address) is kept (privacy notice).'),
  ('signup_networks_days',          '30',  'Days the scrambled sign-up network address is kept (privacy notice).'),
  ('closed_requests_days',          '730', 'Days after closing before vet requests and farm reports lose names, phones and notes (privacy notice).'),
  ('audit_log_days',                '1825', 'Days the staff action log is kept (data protection policy).')
on conflict (key) do nothing;

create or replace function public.run_retention()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_events   bigint;
  n_contacts bigint;
  n_sessions bigint;
  n_attempts bigint;
  n_networks bigint;
  n_requests bigint;
  n_reports  bigint;
  n_audit    bigint;
  keep_req   integer := public.setting_int('closed_requests_days', 730);
begin
  -- events_has_actor needs a user or device id: keep a fixed placeholder.
  update public.events
     set user_id = null, anonymous_id = 'expired', session_id = null
   where received_at < now() - make_interval(days => public.setting_int('events_identity_days', 730))
     and (user_id is not null or anonymous_id is distinct from 'expired' or session_id is not null);
  get diagnostics n_events = row_count;

  update public.contact_events
     set actor_id = null, anonymous_id = null
   where created_at < now() - make_interval(days => public.setting_int('contact_events_identity_days', 730))
     and (actor_id is not null or anonymous_id is not null);
  get diagnostics n_contacts = row_count;

  delete from auth.sessions s
   where coalesce(s.revoked_at, s.expires_at) < now() - make_interval(days => public.setting_int('sessions_keep_days', 365));
  get diagnostics n_sessions = row_count;

  delete from auth.sign_in_attempts a
   where a.at < now() - make_interval(days => public.setting_int('sign_in_attempts_days', 365));
  get diagnostics n_attempts = row_count;

  delete from auth.signup_networks n
   where n.at < now() - make_interval(days => public.setting_int('signup_networks_days', 30));
  get diagnostics n_networks = row_count;

  -- contact_phone is required, so it becomes a fixed dummy number.
  update public.service_requests
     set requester_id = null, contact_name = null, contact_phone = '254700000000', description = null, place = null
   where status in ('completed', 'cancelled', 'expired')
     and coalesce(closed_at, created_at) < now() - make_interval(days => keep_req)
     and (requester_id is not null or contact_name is not null or contact_phone <> '254700000000'
          or description is not null or place is not null);
  get diagnostics n_requests = row_count;

  update public.farm_reports
     set reporter_id = null, note = null
   where resolved_at < now() - make_interval(days => keep_req)
     and (reporter_id is not null or note is not null);
  get diagnostics n_reports = row_count;

  delete from auth.audit_log l
   where l.at < now() - make_interval(days => public.setting_int('audit_log_days', 1825));
  get diagnostics n_audit = row_count;

  return jsonb_build_object(
    'events_anonymised', n_events, 'contact_events_anonymised', n_contacts,
    'sessions_deleted', n_sessions, 'sign_in_attempts_deleted', n_attempts,
    'signup_networks_deleted', n_networks, 'vet_requests_anonymised', n_requests,
    'farm_reports_anonymised', n_reports, 'audit_log_deleted', n_audit);
end;
$$;
revoke execute on function public.run_retention() from public, anon, authenticated;
