'use client';

import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { payAd, simulateFeatured } from '@/domains/promotions/actions';
import type { PromotionState } from '@/domains/promotions/queries';
import { kes } from '@/lib/format';
import { isKenyanMobile } from '@/lib/phone';

/** Pay for an approved ad: M-Pesa prompt through Pesi, then wait for the answer. */
export function AdPay({
  promotionId,
  amount,
  defaultPhone,
  simulate,
}: {
  promotionId: string;
  amount: number;
  defaultPhone: string;
  simulate: boolean;
}) {
  const t = useTranslations('featured');
  const ta = useTranslations('ads');
  const format = useFormatter();
  const router = useRouter();
  const [phone, setPhone] = useState(defaultPhone);
  const [sent, setSent] = useState(false);
  const [state, setState] = useState<PromotionState | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  // While a prompt is out, poll every 3 s (up to 3 minutes).
  useEffect(() => {
    if (!sent) return;
    let n = 0;
    const timer = setInterval(async () => {
      n += 1;
      const response = await fetch(`/api/promotions/${promotionId}`, { cache: 'no-store' }).catch(() => null);
      if (response?.ok) {
        const next = (await response.json()) as PromotionState;
        setState(next);
        if (next.status === 'active' || (next.payment && next.payment !== 'requested')) {
          clearInterval(timer);
          if (next.status === 'active') router.refresh();
        }
      }
      if (n > 60) clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [sent, promotionId, router]);

  function pay() {
    setError('');
    if (!isKenyanMobile(phone)) {
      setError(t('errors.phone'));
      return;
    }
    start(async () => {
      const r = await payAd(promotionId, phone);
      if (!r.ok) {
        setError(t.has(`errors.${r.error}`) ? t(`errors.${r.error}`, { detail: r.detail ?? '' }) : (r.detail ?? r.error));
        return;
      }
      setSent(true);
      setState((s) => (s ? { ...s, payment: 'requested' } : s));
    });
  }

  if (state?.status === 'active') {
    return (
      <p role="status" className="rounded-xl bg-lime/40 px-3 py-2.5 text-sm font-semibold">
        {ta('paid', {
          date: format.dateTime(new Date(state.starts_at ?? Date.now()), { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' }),
        })}
      </p>
    );
  }

  const waiting = sent && (!state || state.payment === 'requested');
  const failed = state && state.payment && state.payment !== 'requested' && state.payment !== 'succeeded';

  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor={`pay-${promotionId}`} className="text-sm font-bold">
        {t('phone')}
      </label>
      <input
        id={`pay-${promotionId}`}
        type="tel"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        className="input tabular-nums"
        disabled={waiting}
      />
      {waiting ? (
        <div className="flex items-start gap-3" role="status">
          <span className="relative mt-1 flex size-3 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-sprout opacity-60" />
            <span className="relative inline-flex size-3 rounded-full bg-sprout-deep" />
          </span>
          <p className="font-semibold">{t('waiting')}</p>
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {t('failed', { reason: state?.payment_desc ?? state?.payment ?? '' })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {error}
        </p>
      ) : null}
      {waiting && simulate ? (
        <div className="grid grid-cols-2 gap-2">
          {(['success', 'cancel'] as const).map((outcome) => (
            <button
              key={outcome}
              type="button"
              disabled={pending}
              className={`${outcome === 'success' ? 'btn-primary' : 'btn-secondary'} min-h-11 text-sm`}
              onClick={() =>
                start(async () => {
                  const r = await simulateFeatured(promotionId, outcome);
                  if (!r.ok) setError(t.has(`errors.${r.error}`) ? t(`errors.${r.error}`, { detail: '' }) : r.error);
                  const response = await fetch(`/api/promotions/${promotionId}`, { cache: 'no-store' });
                  if (response.ok) setState((await response.json()) as PromotionState);
                  router.refresh();
                })
              }
            >
              {outcome === 'success' ? t('simulatePay') : t('simulateCancel')}
            </button>
          ))}
        </div>
      ) : null}
      {!waiting ? (
        <button type="button" disabled={pending} onClick={pay} className="btn-primary min-h-12">
          <Icon name="wallet" size={18} />
          {failed ? t('tryAgain') : t('pay', { price: kes(amount) })}
        </button>
      ) : null}
    </div>
  );
}
