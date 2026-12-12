-- i12farm · Two-step sign-in (authenticator app codes), required for admins
-- (review, Dec 2026). Admin accounts approve payouts and can sign in as anyone
-- with a one-time link, so a stolen admin password must not be enough.
--
-- auth.users
--   totp_secret       base32 secret; set when setup starts, in use once totp_enabled_at is set
--   totp_enabled_at   two-step is on
--   totp_last_step    last 30-second step accepted (a code works once)
--   totp_recovery     SHA-256 (hex) of unused one-time recovery codes
-- auth.sessions
--   mfa_pending       signed in with the first step only: the app treats the
--                     session as signed out until the code is given
--   mfa_failures      wrong codes on this session (5 ends it)
-- Lost phone and no recovery codes? As the database owner:
--   update auth.users set totp_secret = null, totp_enabled_at = null, totp_recovery = '{}' where email = '...';

alter table auth.users add column if not exists totp_secret text;
alter table auth.users add column if not exists totp_enabled_at timestamptz;
alter table auth.users add column if not exists totp_last_step bigint;
alter table auth.users add column if not exists totp_recovery text[] not null default '{}';

alter table auth.sessions add column if not exists mfa_pending boolean not null default false;
alter table auth.sessions add column if not exists mfa_failures smallint not null default 0;
alter table auth.sessions add column if not exists mfa_at timestamptz;
