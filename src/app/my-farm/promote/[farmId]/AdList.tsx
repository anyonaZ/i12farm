'use client';

import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { cancelAd } from '@/domains/promotions/actions';
import type { AdStats, FarmAd } from '@/domains/promotions/queries';
import { kes } from '@/lib/format';
import { AdPay } from './AdPay';

const TONE: Record<string, string> = {
  awaiting_review: 'bg-mint text-forest',
  awaiting_payment: 'bg-amber/25 text-ink',
  active: 'bg-lime text-ink',
  refused: 'bg-amber/25 text-ink',
  expired: 'bg-mint text-soil',
  cancelled: 'bg-mint text-soil',
};

/** The farm's ads, newest first, with pay and withdraw where they apply. */
export function AdList({
  farmId,
  ads,
  stats,
  defaultPhone,
  simulate,
}: {
  farmId: string;
  ads: FarmAd[];
  stats: Record<string, AdStats>;
  defaultPhone: string;
  simulate: boolean;
}) {
  const t = useTranslations('ads');
  const format = useFormatter();
  const router = useRouter();
  const [pending, start] = useTransition();
  const day = (iso: string) => format.dateTime(new Date(iso), { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' });

  if (ads.length === 0) return <p className="text-sm text-soil">{t('none')}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {ads.map((ad) => {
        const scheduled = ad.status === 'active' && ad.starts_at && new Date(ad.starts_at) > new Date();
        return (
          <li key={ad.id} className="card gap-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold">{t(`placements.${ad.placement}.name`)}</h3>
                <p className="text-sm text-soil">
                  {[ad.listing_title, ad.county_name, t('weeksN', { n: Math.round(ad.days / 7) }), kes(ad.amount_kes)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {ad.headline ? <p className="text-sm">“{ad.headline}”</p> : null}
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TONE[ad.status] ?? 'bg-mint'}`}>
                {scheduled ? t('status.scheduled', { date: day(ad.starts_at!) }) : t(`status.${ad.status}`)}
              </span>
            </div>
            {ad.starts_at && ad.ends_at && (ad.status === 'active' || ad.status === 'expired') ? (
              <p className="text-sm tabular-nums text-soil">{t('runs', { start: day(ad.starts_at), end: day(ad.ends_at) })}</p>
            ) : null}
            {stats[ad.id] ? (
              <p className="text-sm text-soil">
                <span className="font-semibold text-ink">{t('stats.title')}: </span>
                {[
                  ad.placement === 'sponsored_farm' ? null : t('stats.seen', { n: stats[ad.id].seen }),
                  ad.placement === 'sponsored_farm' ? null : t('stats.taps', { n: stats[ad.id].taps }),
                  t('stats.views', { n: stats[ad.id].farm_views }),
                  t('stats.contacts', { n: stats[ad.id].contacts }),
                  t('stats.orders', { n: stats[ad.id].orders }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}
            {ad.status === 'refused' && ad.review_note ? (
              <p className="rounded-xl bg-amber/15 px-3 py-2 text-sm">{t('reason', { note: ad.review_note })}</p>
            ) : null}
            {ad.status === 'awaiting_payment' ? (
              <>
                <p className="text-xs text-soil">{t('payWithin')}</p>
                <AdPay promotionId={ad.id} amount={ad.amount_kes} defaultPhone={defaultPhone} simulate={simulate} />
              </>
            ) : null}
            {ad.status === 'awaiting_review' || ad.status === 'awaiting_payment' ? (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await cancelAd(ad.id, farmId);
                    router.refresh();
                  })
                }
                className="self-start text-sm font-semibold text-soil underline"
              >
                {t('withdraw')}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
