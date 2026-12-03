'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { FarmCover } from '@/components/farm/FarmCover';
import { VerifiedBadge } from '@/components/farm/FarmCard';
import { track } from '@/lib/analytics/track';
import { kes } from '@/lib/format';

export interface HomeCardFarm {
  id: string;
  slug: string;
  name: string;
  place: string;
  label: string;
  category: string | undefined;
  cover_path: string | null;
  verified: boolean;
  has_tours: boolean;
  min_price_kes: number | null;
  min_price_unit: string | null;
  rating: number | null;
  review_count: number;
}

/** The grey label on paid positions. Kept plain on purpose: it must never look like Verified. */
export function SponsoredBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-soil ring-1 ring-line">
      {label}
    </span>
  );
}

export function ToursBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber px-2 py-0.5 text-xs font-bold text-ink">
      <Icon name="calendar" size={12} />
      {label}
    </span>
  );
}

/** A farm in a sideways Home row. */
export function HomeFarmCard({ farm, sponsored, row }: { farm: HomeCardFarm; sponsored: boolean; row: string }) {
  const t = useTranslations();
  return (
    <Link
      href={`/f/${farm.slug}`}
      onClick={() => track('home.card_tapped', { row, farm: farm.id, sponsored })}
      className="flex w-[68%] max-w-64 shrink-0 snap-start flex-col gap-2 lg:w-60"
    >
      <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl">
        <FarmCover id={farm.id} name={farm.name} category={farm.category} coverPath={farm.cover_path} sizes="256px" />
        <span className="absolute left-2 top-2 flex flex-wrap gap-1.5">
          {sponsored ? <SponsoredBadge label={t('home.sponsored')} /> : null}
          {farm.verified ? <VerifiedBadge label={t('farm.verified')} /> : null}
          {farm.has_tours ? <ToursBadge label={t('home.toursBadge')} /> : null}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate font-bold">{farm.name}</span>
        <span className="block truncate text-sm text-soil">{farm.place}</span>
        <span className="block truncate text-sm text-soil">{farm.label}</span>
      </span>
      <span className="-mt-1 flex items-center justify-between gap-2 text-sm">
        {farm.min_price_kes !== null ? (
          <span className="min-w-0 truncate font-bold tabular-nums">
            {kes(farm.min_price_kes)}{' '}
            <small className="font-medium text-soil">
              {t('farm.per', { unit: t.has(`units.${farm.min_price_unit ?? 'kg'}`) ? t(`units.${farm.min_price_unit ?? 'kg'}` as never) : (farm.min_price_unit ?? '') })}
            </small>
          </span>
        ) : (
          <span className="text-soil">{t('farm.onRequest')}</span>
        )}
        {farm.review_count > 0 ? (
          <span
            className="inline-flex items-center gap-1 font-semibold"
            aria-label={t('farmPage.rating', { avg: String(farm.rating), n: farm.review_count })}
          >
            <Icon name="star" size={13} className="fill-amber text-amber" />
            {farm.rating}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

/** The wide card at the top of Home: the admin's Farm of the week, or the top verified farm. */
export function SpotlightCard({ farm, title }: { farm: HomeCardFarm; title: string }) {
  const t = useTranslations();
  return (
    <Link
      href={`/f/${farm.slug}`}
      onClick={() => track('home.card_tapped', { row: 'spotlight', farm: farm.id, sponsored: false })}
      className="relative block aspect-[16/10] overflow-hidden rounded-3xl lg:aspect-[21/8]"
    >
      <FarmCover id={farm.id} name={farm.name} category={farm.category} coverPath={farm.cover_path} sizes="(min-width: 1024px) 1100px, 100vw" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" aria-hidden="true" />
      <span className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-4 text-white lg:p-6">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-bold text-ink">{title}</span>
          {farm.has_tours ? <ToursBadge label={t('home.toursBadge')} /> : null}
        </span>
        <span className="text-2xl font-extrabold leading-tight lg:text-3xl">{farm.name}</span>
        <span className="text-sm text-white/85">
          {farm.place} · {farm.label}
        </span>
      </span>
    </Link>
  );
}
