'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { reviewAd, saveAdSettings, type AdPlacementSettings } from '@/domains/admin/actions';
import type { AdminAd, AdSettings } from '@/domains/promotions/queries';
import { kes } from '@/lib/format';

const KEYS = ['sponsored_farm', 'sponsored_product', 'vet_spotlight', 'prices_banner'] as const;

function useRun() {
  const t = useTranslations('admin');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState('');
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setMessage(r.ok ? t('done') : t('error', { reason: r.error ?? '' }));
      router.refresh();
    });
  return { pending, message, run };
}

function AdSummary({ ad }: { ad: AdminAd }) {
  const t = useTranslations('ads');
  const ta = useTranslations('adminAds');
  return (
    <div className="min-w-0">
      <p className="font-bold">
        <Link href={`/f/${ad.farm_slug}`} className="underline decoration-line underline-offset-2">
          {ad.farm_name}
        </Link>
        {ad.verified ? <span className="ml-1.5 text-xs font-semibold text-sprout-deep">{ta('verified')}</span> : null}
      </p>
      <p className="text-sm text-soil">
        {[
          t(`placements.${ad.placement}.name`),
          ad.listing_title,
          ad.county_name,
          ta('total', { weeks: t('weeksN', { n: Math.round(ad.days / 7) }), amount: kes(ad.amount_kes) }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {ad.headline ? <p className="text-sm">“{ad.headline}”</p> : null}
    </div>
  );
}

function ReviewRow({ ad }: { ad: AdminAd }) {
  const ta = useTranslations('adminAds');
  const [note, setNote] = useState('');
  const { pending, message, run } = useRun();
  return (
    <li className="flex flex-col gap-2 border-t border-line py-3 first:border-t-0">
      <AdSummary ad={ad} />
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {ta('note')}
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="input" />
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={pending} className="btn-primary w-auto px-5" onClick={() => run(() => reviewAd(ad.id, true, note))}>
          {ta('approve')}
        </button>
        <button
          type="button"
          disabled={pending || !note.trim()}
          className="btn-secondary w-auto px-5"
          onClick={() => run(() => reviewAd(ad.id, false, note))}
        >
          {ta('refuse')}
        </button>
      </div>
      {message ? <p className="text-xs font-semibold text-soil">{message}</p> : null}
    </li>
  );
}

/** Admin → Ads: review queue, what is running, and ad prices. */
export function AdsAdmin({ ads, settings }: { ads: AdminAd[]; settings: AdSettings }) {
  const t = useTranslations('ads');
  const ta = useTranslations('adminAds');
  const tA = useTranslations('admin');
  const format = useFormatter();
  const day = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' });
  const queue = ads.filter((a) => a.status === 'awaiting_review');
  const rest = ads.filter((a) => a.status !== 'awaiting_review');

  const [p, setP] = useState<Record<string, { slots: string; busy: string; other: string }>>(
    Object.fromEntries(
      KEYS.map((k) => [
        k,
        {
          slots: String(settings.placements[k].slots),
          busy: String(settings.placements[k].week[0]),
          other: String(settings.placements[k].week[1]),
        },
      ]),
    ),
  );
  const [busyCounties, setBusyCounties] = useState(settings.busyCounties.join(', '));
  const [discount, setDiscount] = useState(String(settings.verifiedDiscountPct));
  const [review, setReview] = useState(settings.requireReview);
  const { pending, message, run } = useRun();
  const num = (v: string) => v.replace(/\D/g, '').slice(0, 6);

  return (
    <>
      <section className="card gap-2">
        <h2 className="text-lg font-bold">
          {ta('queueTitle')} {queue.length ? <span className="tabular-nums text-soil">({queue.length})</span> : null}
        </h2>
        {queue.length === 0 ? <p className="text-sm text-soil">{ta('queueEmpty')}</p> : null}
        <ul className="flex flex-col">
          {queue.map((ad) => (
            <ReviewRow key={ad.id} ad={ad} />
          ))}
        </ul>
      </section>

      <section className="card gap-2">
        <h2 className="text-lg font-bold">{ta('listTitle')}</h2>
        {rest.length === 0 ? <p className="text-sm text-soil">{ta('listEmpty')}</p> : null}
        <ul className="flex flex-col">
          {rest.map((ad) => {
            const scheduled = ad.status === 'active' && ad.starts_at && new Date(ad.starts_at) > new Date();
            return (
              <li key={ad.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-line py-3 first:border-t-0">
                <AdSummary ad={ad} />
                <div className="text-right text-sm">
                  <p className="font-semibold">
                    {scheduled ? t('status.scheduled', { date: day(ad.starts_at!) }) : t(`status.${ad.status}`)}
                  </p>
                  {ad.starts_at && ad.ends_at ? (
                    <p className="tabular-nums text-soil">{t('runs', { start: day(ad.starts_at), end: day(ad.ends_at) })}</p>
                  ) : null}
                  {ad.review_note ? <p className="text-soil">{ad.review_note}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card gap-3">
        <h2 className="text-lg font-bold">{ta('settingsTitle')}</h2>
        <p className="text-sm text-soil">{ta('settingsIntro')}</p>
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs text-soil">
                <th className="py-1.5 pr-2 font-semibold" />
                <th className="px-1.5 py-1.5 font-semibold">{ta('slots')}</th>
                <th className="px-1.5 py-1.5 font-semibold">{ta('priceBusy')}</th>
                <th className="px-1.5 py-1.5 font-semibold">{ta('priceOther')}</th>
              </tr>
            </thead>
            <tbody>
              {KEYS.map((k) => (
                <tr key={k} className="border-t border-line">
                  <th scope="row" className="py-1.5 pr-2 text-left font-bold">
                    {t(`placements.${k}.name`)}
                  </th>
                  {(['slots', 'busy', 'other'] as const).map((f) => (
                    <td key={f} className="px-1.5 py-1.5">
                      <input
                        inputMode="numeric"
                        aria-label={`${t(`placements.${k}.name`)}: ${f === 'slots' ? ta('slots') : f === 'busy' ? ta('priceBusy') : ta('priceOther')}`}
                        value={p[k][f]}
                        onChange={(e) => setP({ ...p, [k]: { ...p[k], [f]: num(e.target.value) } })}
                        className="input min-h-11 w-24 px-2 tabular-nums"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <label className="flex flex-col gap-1 text-sm font-bold">
          {ta('busyCounties')}
          <input value={busyCounties} onChange={(e) => setBusyCounties(e.target.value)} className="input tabular-nums" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          {ta('discount')}
          <input
            inputMode="numeric"
            value={discount}
            onChange={(e) => setDiscount(num(e.target.value).slice(0, 2))}
            className="input w-24 tabular-nums"
          />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="size-5 accent-sprout-deep" checked={review} onChange={() => setReview(!review)} />
          {ta('requireReview')}
        </label>
        <button
          type="button"
          disabled={pending}
          className="btn-primary"
          onClick={() =>
            run(() =>
              saveAdSettings({
                placements: Object.fromEntries(
                  KEYS.map((k) => [k, { slots: Number(p[k].slots), week: [Number(p[k].busy), Number(p[k].other)] }]),
                ) as AdPlacementSettings,
                busyCounties: busyCounties
                  .split(/[,\s]+/)
                  .filter(Boolean)
                  .map(Number),
                verifiedDiscountPct: Number(discount) || 0,
                requireReview: review,
              }),
            )
          }
        >
          {tA('save')}
        </button>
        {message ? <p className="text-xs font-semibold text-soil">{message}</p> : null}
      </section>
    </>
  );
}
