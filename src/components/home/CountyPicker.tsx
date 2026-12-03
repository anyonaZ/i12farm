'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { track } from '@/lib/analytics/track';
import { COUNTY_COOKIE } from '@/lib/county-cookie';

/** Which county Home shows. The choice is remembered on this device for 6 months. */
export function CountyPicker({ counties, value }: { counties: { code: number; name: string }[]; value: number | null }) {
  const t = useTranslations('home');
  const router = useRouter();
  return (
    <label className="relative inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface pl-3 pr-8 text-sm font-semibold">
      <Icon name="pin" size={16} className="text-sprout-deep" />
      <span className="sr-only">{t('countyLabel')}</span>
      <select
        value={value ?? 'all'}
        onChange={(e) => {
          const v = e.target.value;
          document.cookie = `${COUNTY_COOKIE}=${v}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
          track('explore.county_selected', { county: v === 'all' ? null : Number(v), from: 'home' });
          router.push(v === 'all' ? '/?county=all' : `/?county=${v}`);
        }}
        className="appearance-none bg-transparent py-2 outline-none"
      >
        <option value="all">{t('allCounties')}</option>
        {counties.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-3 text-soil" aria-hidden="true">
        ▾
      </span>
    </label>
  );
}

export function HomeViewTracker({ county }: { county: number | null }) {
  useEffect(() => {
    track('home.viewed', { county });
  }, [county]);
  return null;
}
