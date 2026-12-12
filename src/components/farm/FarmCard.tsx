'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { kes } from '@/lib/format';
import type { FarmSummary } from '@/domains/farms/types';
import { FarmCover } from './FarmCover';

export function FarmCard({
  farm,
  categoryName,
  layout,
  selected,
}: {
  farm: FarmSummary;
  categoryName: (slug: string) => string;
  layout: 'compact' | 'wide' | 'tile';
  selected?: boolean;
}) {
  const t = useTranslations();
  const price =
    farm.min_price_kes !== null ? (
      <span className="font-bold tabular-nums">
        {kes(farm.min_price_kes)}{' '}
        <small className="font-medium text-soil">{t('farm.per', { unit: t(`units.${farm.min_price_unit ?? 'kg'}`) })}</small>
      </span>
    ) : (
      <span className="text-sm text-soil">{t('farm.onRequest')}</span>
    );
  const place = [farm.place_name, farm.county_name].filter(Boolean).join(' · ');
  const rating =
    farm.review_count > 0 ? (
      <span
        className="inline-flex items-center gap-1 text-sm font-semibold"
        aria-label={t('farmPage.rating', { avg: String(farm.rating), n: farm.review_count })}
      >
        <Icon name="star" size={13} className="fill-amber text-amber" />
        {farm.rating} <span className="font-normal text-soil">({farm.review_count})</span>
      </span>
    ) : null;

  // Small photo-first card for grids of 3 or more per row (phones included):
  // photo, name, place and price only, with icon-sized badges.
  if (layout === 'tile') {
    return (
      <Link
        href={`/f/${farm.slug}`}
        className={`flex min-w-0 flex-col gap-1 rounded-xl ${selected ? 'shadow-[0_0_0_3px_var(--color-sprout)]' : ''}`}
      >
        <span className="relative block aspect-[4/3] overflow-hidden rounded-xl">
          <FarmCover
            id={farm.id}
            name={farm.name}
            category={farm.categories[0]}
            coverPath={farm.cover_path}
            sizes="(max-width: 640px) 34vw, 240px"
          />
          {farm.featured ? (
            <span className="absolute left-1.5 top-1.5 inline-flex max-w-[calc(100%-2.25rem)] items-center gap-0.5 rounded-full bg-ink px-1.5 py-px text-[10px] font-bold leading-4 text-lime">
              <Icon name="star" size={10} className="shrink-0 fill-lime" />
              <span className="truncate">{t('featured.badge')}</span>
            </span>
          ) : null}
          {farm.verified ? (
            <span
              title={t('farm.verified')}
              className="absolute right-1.5 top-1.5 inline-flex size-5 items-center justify-center rounded-full bg-lime text-ink"
            >
              <Icon name="check" size={12} />
              <span className="sr-only">{t('farm.verified')}</span>
            </span>
          ) : null}
        </span>
        <span className="truncate text-[13px] font-bold leading-tight sm:text-sm">{farm.name}</span>
        <span className="truncate text-xs text-soil">{farm.county_name ?? farm.place_name}</span>
        <span className="truncate text-xs">
          {farm.min_price_kes !== null ? (
            <span className="font-bold tabular-nums">{kes(farm.min_price_kes)}</span>
          ) : (
            <span className="text-soil">{t('farm.onRequest')}</span>
          )}
          {farm.review_count > 0 ? (
            <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold">
              <Icon name="star" size={10} className="fill-amber text-amber" />
              {farm.rating}
            </span>
          ) : null}
        </span>
      </Link>
    );
  }

  if (layout === 'compact') {
    return (
      <Link
        href={`/f/${farm.slug}`}
        className={`flex w-[78%] max-w-80 shrink-0 snap-start gap-3 rounded-2xl border bg-surface p-2.5 ${
          selected ? 'border-sprout shadow-[inset_0_0_0_2px_var(--color-sprout)]' : 'border-line'
        }`}
      >
        <span className="aspect-square w-23 shrink-0 overflow-hidden rounded-xl">
          <FarmCover id={farm.id} name={farm.name} category={farm.categories[0]} coverPath={farm.cover_path} sizes="92px" />
        </span>
        <span className="flex min-w-0 flex-col justify-center gap-0.5">
          <span className="truncate font-bold">{farm.name}</span>
          <span className="truncate text-sm text-soil">{place}</span>
          <span className="truncate text-sm text-soil">{farm.categories.map(categoryName).join(', ')}</span>
          {price}
          <span className="flex items-center gap-2">
            {rating}
            {farm.featured ? <FeaturedBadge label={t('featured.badge')} /> : null}
            {farm.verified ? <VerifiedBadge label={t('farm.verified')} /> : null}
          </span>
        </span>
      </Link>
    );
  }

  return (
    <Link href={`/f/${farm.slug}`} className="flex flex-col gap-2.5">
      <span className="relative block aspect-[16/10] overflow-hidden rounded-2xl">
        <FarmCover id={farm.id} name={farm.name} category={farm.categories[0]} coverPath={farm.cover_path} />
        <span className="absolute left-2.5 top-2.5 flex gap-1.5">
          {farm.featured ? <FeaturedBadge label={t('featured.badge')} /> : null}
          {farm.verified ? <VerifiedBadge label={t('farm.verified')} /> : null}
        </span>
      </span>
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-base font-bold">{farm.name}</span>
        {price}
      </span>
      <span className="-mt-1.5 flex items-center justify-between gap-2 text-sm text-soil">
        <span className="min-w-0 truncate">
          {place}
          {farm.lng === null ? ` · ${t('explore.hiddenOnMap')}` : ''}
        </span>
        {rating}
      </span>
      <span className="-mt-1.5 text-sm text-soil">
        {farm.categories.map(categoryName).join(' · ')} · {t('farm.products', { n: farm.listing_count })}
      </span>
    </Link>
  );
}

export function FeaturedBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-lime">
      <Icon name="star" size={12} className="fill-lime" />
      {label}
    </span>
  );
}

export function VerifiedBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2 py-0.5 text-xs font-bold text-ink">
      <Icon name="check" size={12} />
      {label}
    </span>
  );
}
