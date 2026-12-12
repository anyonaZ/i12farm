'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { getBook, payBook, simulateBook } from '@/domains/books/actions';
import type { BookPurchaseState } from '@/domains/books/queries';
import { kes } from '@/lib/format';
import { isKenyanMobile } from '@/lib/phone';

/** "Get" (free) or "Buy with M-Pesa": the prompt goes to the phone, then we wait for Pesi's answer. */
export function BuyBook({
  bookId,
  slug,
  price,
  defaultPhone,
  simulate,
  waiting: resumed,
}: {
  bookId: string;
  slug: string;
  price: number;
  defaultPhone: string;
  simulate: boolean;
  waiting: { id: string; amount_kes: number } | null;
}) {
  const t = useTranslations('ebooks');
  const tf = useTranslations('featured');
  const router = useRouter();
  const [phone, setPhone] = useState(defaultPhone);
  const [purchaseId, setPurchaseId] = useState<string | null>(resumed?.id ?? null);
  const [sent, setSent] = useState(false);
  const [state, setState] = useState<BookPurchaseState | null>(null);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  // While a prompt is out, poll every 3 s (up to 3 minutes).
  useEffect(() => {
    if (!sent || !purchaseId) return;
    let n = 0;
    const timer = setInterval(async () => {
      n += 1;
      const response = await fetch(`/api/books/purchases/${purchaseId}`, { cache: 'no-store' }).catch(() => null);
      if (response?.ok) {
        const next = (await response.json()) as BookPurchaseState;
        setState(next);
        if (next.status === 'paid' || (next.payment && next.payment !== 'requested')) {
          clearInterval(timer);
          if (next.status === 'paid') router.refresh();
        }
      }
      if (n > 60) clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [sent, purchaseId, router]);

  function message(r: { error: string; detail?: string }) {
    if (t.has(`errors.${r.error}`)) return t(`errors.${r.error}`);
    if (tf.has(`errors.${r.error}`)) return tf(`errors.${r.error}`, { detail: r.detail ?? '' });
    return r.detail ?? r.error;
  }

  function buy() {
    setError('');
    if (price > 0 && !isKenyanMobile(phone)) {
      setError(tf('errors.phone'));
      return;
    }
    start(async () => {
      let id = purchaseId;
      if (!id || price === 0) {
        const got = await getBook(bookId);
        if (!got.ok) {
          setError(message(got));
          return;
        }
        if (got.data.status === 'paid') {
          router.push(`/ebooks/${slug}/read`);
          router.refresh();
          return;
        }
        id = got.data.id;
        setPurchaseId(id);
      }
      const r = await payBook(id, phone);
      if (!r.ok) {
        setError(message(r));
        return;
      }
      setSent(true);
      setState((s) => (s ? { ...s, payment: 'requested' } : s));
    });
  }

  if (state?.status === 'paid') {
    return (
      <div className="flex flex-col gap-2">
        <p role="status" className="rounded-xl bg-lime/40 px-3 py-2.5 text-sm font-semibold">
          {t('paid')}
        </p>
        <a href={`/ebooks/${slug}/read`} className="btn-primary min-h-12">
          <Icon name="book" size={18} />
          {t('read')}
        </a>
      </div>
    );
  }

  const waiting = sent && (!state || state.payment === 'requested');
  const failed = state && state.payment && state.payment !== 'requested' && state.payment !== 'succeeded';

  return (
    <div className="flex flex-col gap-2.5">
      {price > 0 ? (
        <>
          <label htmlFor="book-phone" className="text-sm font-bold">
            {tf('phone')}
          </label>
          <input
            id="book-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input tabular-nums"
            disabled={waiting}
          />
        </>
      ) : null}
      {waiting ? (
        <div className="flex items-start gap-3" role="status">
          <span className="relative mt-1 flex size-3 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-sprout opacity-60" />
            <span className="relative inline-flex size-3 rounded-full bg-sprout-deep" />
          </span>
          <p className="font-semibold">{tf('waiting')}</p>
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {tf('failed', { reason: state?.payment_desc ?? state?.payment ?? '' })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {error}
        </p>
      ) : null}
      {waiting && simulate && purchaseId ? (
        <div className="grid grid-cols-2 gap-2">
          {(['success', 'cancel'] as const).map((outcome) => (
            <button
              key={outcome}
              type="button"
              disabled={pending}
              className={`${outcome === 'success' ? 'btn-primary' : 'btn-secondary'} min-h-11 text-sm`}
              onClick={() =>
                start(async () => {
                  await simulateBook(purchaseId, outcome);
                  const response = await fetch(`/api/books/purchases/${purchaseId}`, { cache: 'no-store' });
                  if (response.ok) setState((await response.json()) as BookPurchaseState);
                  router.refresh();
                })
              }
            >
              {outcome === 'success' ? tf('simulatePay') : tf('simulateCancel')}
            </button>
          ))}
        </div>
      ) : null}
      {!waiting ? (
        <button type="button" disabled={pending} onClick={buy} className="btn-primary min-h-12">
          <Icon name={price > 0 ? 'wallet' : 'plus'} size={18} />
          {price === 0 ? t('getFree') : failed ? tf('tryAgain') : t('buy', { price: kes(price) })}
        </button>
      ) : null}
    </div>
  );
}
