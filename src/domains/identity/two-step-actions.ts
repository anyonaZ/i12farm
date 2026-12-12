'use server';

import { redirect } from 'next/navigation';
import { audit, checkPassword } from '@/lib/auth/accounts';
import { completeTwoStep, getPendingSession, revokeOtherSessions } from '@/lib/auth/session';
import { hashRecoveryCode, matchCode, newRecoveryCodes } from '@/lib/auth/totp';
import { getViewer } from '@/lib/auth/viewer';
import { recordEvent } from '@/lib/analytics/server';
import { getSql, withUser } from '@/lib/db';
import { safeNextPath } from '@/lib/http';
import { sendMail } from '@/lib/mail';
import { siteUrl } from '@/lib/env';

export interface TwoStepState {
  error?: 'wrongCode' | 'expired' | 'password' | 'signedOut';
  codes?: string[];
}

const MAX_FAILURES = 5;

/** Second step of sign-in: a code from the authenticator app, or one recovery code. */
export async function verifyTwoStep(_prev: TwoStepState, form: FormData): Promise<TwoStepState> {
  const pending = await getPendingSession();
  if (!pending) return { error: 'expired' };
  const next = safeNextPath(String(form.get('next') ?? ''));
  const code = String(form.get('code') ?? '').trim();
  const sql = getSql();
  const [user] = await sql<{ secret: string; last_step: number | null; recovery: string[] }[]>`
    select totp_secret as secret, totp_last_step as last_step, totp_recovery as recovery
    from auth.users where id = ${pending.userId} and totp_enabled_at is not null`;
  if (!user) return { error: 'expired' };

  let ok = false;
  const step = matchCode(user.secret, code, user.last_step);
  if (step !== null) {
    // Conditional, so two requests racing with the same code can't both pass.
    const used = await sql`update auth.users set totp_last_step = ${step}
                           where id = ${pending.userId} and (totp_last_step is null or totp_last_step < ${step}) returning id`;
    ok = used.length === 1;
  } else if (/^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(code)) {
    const hash = hashRecoveryCode(code);
    const used = await sql`update auth.users set totp_recovery = array_remove(totp_recovery, ${hash})
                           where id = ${pending.userId} and ${hash} = any (totp_recovery) returning id`;
    ok = used.length === 1;
    if (ok) await audit(pending.userId, pending.userId, 'two_step.recovery_code_used', { left: user.recovery.length - 1 });
  }

  if (!ok) {
    const [s] = await sql<{ failures: number }[]>`
      update auth.sessions set mfa_failures = mfa_failures + 1 where id = ${pending.id} returning mfa_failures as failures`;
    if (s && s.failures >= MAX_FAILURES) {
      await sql`update auth.sessions set revoked_at = now(), revoked_reason = 'two_step_failed' where id = ${pending.id}`;
      await audit(pending.userId, pending.userId, 'two_step.too_many_wrong_codes');
      return { error: 'expired' };
    }
    return { error: 'wrongCode' };
  }

  await completeTwoStep(pending.id, pending.userId);
  await withUser(pending.userId, (tx) =>
    recordEvent(tx, { name: 'auth.signed_in', userId: pending.userId, properties: { provider: 'two_step' }, path: '/sign-in/two-step' }),
  );
  redirect(next);
}

/** Turn two-step sign-in on: the code from the app proves the secret was saved there. */
export async function confirmTwoStepSetup(_prev: TwoStepState, form: FormData): Promise<TwoStepState> {
  const viewer = await getViewer();
  if (!viewer) return { error: 'signedOut' };
  if (viewer.twoStep) return {};
  if (viewer.hasPassword && !(await checkPassword(viewer.id, String(form.get('password') ?? '')))) return { error: 'password' };
  const sql = getSql();
  const [user] = await sql<{ secret: string | null }[]>`select totp_secret as secret from auth.users where id = ${viewer.id}`;
  if (!user?.secret) return { error: 'expired' };
  const step = matchCode(user.secret, String(form.get('code') ?? ''), null);
  if (step === null) return { error: 'wrongCode' };

  const { codes, hashes } = newRecoveryCodes();
  await sql`update auth.users set totp_enabled_at = now(), totp_last_step = ${step}, totp_recovery = ${hashes}
            where id = ${viewer.id} and totp_enabled_at is null`;
  await sql`update auth.sessions set mfa_at = now() where id = ${viewer.sessionId}`;
  // Anyone else signed in with only the password is signed out.
  await revokeOtherSessions(viewer.id, viewer.sessionId, 'two_step_turned_on');
  await audit(viewer.id, viewer.id, 'two_step.enabled');
  if (viewer.email) {
    const sw = viewer.preferredLanguage === 'sw';
    await sendMail({
      to: viewer.email,
      subject: sw ? 'Uthibitisho wa hatua mbili umewashwa' : 'Two-step sign-in is now on',
      text: sw
        ? `Uthibitisho wa hatua mbili umewashwa kwenye akaunti yako ya i12farm. Kuanzia sasa, kuingia kunahitaji nambari kutoka kwa programu yako ya uthibitisho.\n\nKama si wewe, wasiliana na i12farm mara moja.\n\n${siteUrl}/account`
        : `Two-step sign-in was turned on for your i12farm account. Signing in now needs a code from your authenticator app.\n\nIf this wasn't you, contact i12farm straight away.\n\n${siteUrl}/account`,
    }).catch(() => undefined);
  }
  // No revalidatePath here: refreshing the page would swap the form for the
  // "is on" view before the recovery codes could be read. The "done" link
  // loads the next page fresh.
  return { codes };
}
