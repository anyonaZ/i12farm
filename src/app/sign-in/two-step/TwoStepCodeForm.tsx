'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useActionState } from 'react';
import { verifyTwoStep, type TwoStepState } from '@/domains/identity/two-step-actions';

export function TwoStepCodeForm({ next }: { next: string }) {
  const t = useTranslations('twoStep');
  const [state, action, pending] = useActionState<TwoStepState, FormData>(verifyTwoStep, {});
  return (
    <form action={action} className="card gap-3.5">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t('codeLabel')}
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          maxLength={9}
          className="h-14 w-full rounded-xl border border-line bg-surface px-3.5 text-center text-2xl font-bold tracking-[0.3em]"
        />
      </label>
      <p className="text-xs text-soil">{t('recoveryHint')}</p>
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? t('checking') : t('continue')}
      </button>
      {state.error ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {t(`errors.${state.error}`)}
          {state.error === 'expired' ? (
            <>
              {' '}
              <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="underline">
                {t('signInAgain')}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </form>
  );
}
