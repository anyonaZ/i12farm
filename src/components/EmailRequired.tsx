'use client';

import { useActionState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { addEmail, type FormState } from '@/domains/identity/actions';

const initial: FormState = {};

/**
 * Email is required for every account since Dec 2026. People who signed up
 * before that (phone only) see this over every page until they add one; the
 * only other way out is to sign out. Shown by the root layout.
 */
export function EmailRequired() {
  const t = useTranslations('emailRequired');
  const ta = useTranslations('auth');
  const router = useRouter();
  const [state, action, pending] = useActionState(addEmail, initial);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    if (state.done) router.refresh();
  }, [state.done, router]);

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/60 p-4 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-required-title"
        className="flex w-full max-w-md flex-col gap-4 rounded-3xl bg-surface p-6 shadow-xl"
      >
        <span className="grid size-12 place-items-center rounded-full bg-mint text-sprout-deep">
          <Icon name="mail" size={24} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 id="email-required-title" className="text-xl font-extrabold">
            {t('title')}
          </h2>
          <p className="text-sm text-soil">{t('body')}</p>
        </div>
        <form action={action} className="flex flex-col gap-3">
          {state.error ? (
            <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2 text-sm font-semibold">
              {ta.has(`errors.${state.error}`) ? ta(`errors.${state.error}`) : ta('error')}
            </p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="er-email" className="text-sm font-bold">
              {ta('emailLabel')}
            </label>
            <input
              ref={input}
              id="er-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              defaultValue={state.values?.email}
              placeholder="name@example.com"
              className="input"
            />
          </div>
          <button type="submit" disabled={pending || state.done} className="btn-primary">
            {t('save')}
          </button>
        </form>
        <form action="/auth/sign-out" method="post" className="self-center">
          <button type="submit" className="hit text-sm font-semibold text-soil underline">
            {t('signOut')}
          </button>
        </form>
      </div>
    </div>
  );
}
