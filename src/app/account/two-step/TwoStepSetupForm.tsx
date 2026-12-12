'use client';

import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { confirmTwoStepSetup, type TwoStepState } from '@/domains/identity/two-step-actions';

export function TwoStepSetupForm({ needsPassword, next }: { needsPassword: boolean; next: string }) {
  const t = useTranslations('twoStep');
  const [state, action, pending] = useActionState<TwoStepState, FormData>(confirmTwoStepSetup, {});
  const input = 'h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base';

  if (state.codes) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="font-semibold text-sprout-deep">
          {t('turnedOn')}
        </p>
        <p className="text-sm">{t('recoveryIntro')}</p>
        <ul className="grid grid-cols-2 gap-2 rounded-xl bg-mint p-3 font-mono text-base font-bold">
          {state.codes.map((c) => (
            <li key={c} className="text-center">
              {c}
            </li>
          ))}
        </ul>
        <a href={next} className="btn-primary">
          {t('done')}
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t('codeLabel')}
        <input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} className={input} />
      </label>
      {needsPassword ? (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('password')}
          <input name="password" type="password" autoComplete="current-password" required className={input} />
        </label>
      ) : null}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? t('checking') : t('turnOn')}
      </button>
      {state.error ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
    </form>
  );
}
