'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';

// Search, county, sort and "verified only" for the Market. A plain GET form (works
// without JavaScript); with JavaScript a change submits at once, and "Nearest"
// asks for the phone's location first (only rounded, only in the address bar).
export function MarketControls({
  counties,
  value,
  hidden,
}: {
  counties: { code: number; name: string }[];
  value: { q: string; county: string; sort: string; verified: boolean; near: string };
  hidden: Record<string, string>;
}) {
  const t = useTranslations('market');
  const form = useRef<HTMLFormElement>(null);
  const near = useRef<HTMLInputElement>(null);
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);

  const submit = () => form.current?.requestSubmit();
  const onSort = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value !== 'nearest' || near.current?.value) return submit();
    if (!('geolocation' in navigator)) return setDenied(true);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        near.current!.value = `${pos.coords.longitude.toFixed(3)},${pos.coords.latitude.toFixed(3)}`;
        setLocating(false);
        submit();
      },
      () => {
        setLocating(false);
        setDenied(true);
        e.target.value = value.sort === 'nearest' ? 'recommended' : value.sort;
      },
      { maximumAge: 600_000, timeout: 15_000 },
    );
  };

  return (
    <form ref={form} action="/market" method="get" role="search" className="flex flex-col gap-2">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input ref={near} type="hidden" name="near" defaultValue={value.near} />
      <label className="relative flex items-center">
        <span className="sr-only">{t('search')}</span>
        <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 text-soil" />
        <input
          type="search"
          name="q"
          defaultValue={value.q}
          maxLength={80}
          placeholder={t('searchPlaceholder')}
          className="min-h-12 w-full rounded-full border border-line bg-surface pl-10 pr-24 text-base"
        />
        <button type="submit" className="absolute right-1.5 min-h-9 rounded-full bg-sprout-deep px-4 text-sm font-bold text-white">
          {t('go')}
        </button>
      </label>
      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
        <label className="min-w-0">
          <span className="sr-only">{t('county')}</span>
          <select name="county" defaultValue={value.county} onChange={submit} className="min-h-11 w-full rounded-full border border-line bg-surface px-3 text-sm font-semibold sm:w-auto">
            <option value="">{t('allKenya')}</option>
            {counties.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="sr-only">{t('sortLabel')}</span>
          <select name="sort" defaultValue={value.sort} onChange={onSort} className="min-h-11 w-full rounded-full border border-line bg-surface px-3 text-sm font-semibold sm:w-auto">
            <option value="recommended">{t('sort.recommended')}</option>
            <option value="lowest">{t('sort.lowest')}</option>
            <option value="nearest">{t('sort.nearest')}</option>
            <option value="newest">{t('sort.newest')}</option>
          </select>
        </label>
        <label className="col-span-2 inline-flex min-h-11 cursor-pointer items-center gap-2 justify-self-start rounded-full border border-line bg-surface px-3 text-sm font-semibold">
          <input type="checkbox" name="verified" value="1" defaultChecked={value.verified} onChange={submit} className="size-4 accent-[var(--color-sprout-deep)]" />
          {t('verifiedOnly')}
        </label>
        {locating ? <span className="col-span-2 text-sm text-soil" role="status">{t('locating')}</span> : null}
        {denied ? <span className="col-span-2 text-sm text-danger" role="status">{t('noLocation')}</span> : null}
      </div>
    </form>
  );
}
