'use client';

import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Icon } from '@/components/Icon';
import { requestAd } from '@/domains/promotions/actions';
import type { AdPlacement, AdSettings } from '@/domains/promotions/queries';
import { kes } from '@/lib/format';

const PLACEMENTS: AdPlacement[] = ['sponsored_farm', 'sponsored_product', 'vet_spotlight', 'prices_banner'];
const WEEKS = [1, 2, 4, 8];

/** Choose an ad: where, which product or county, how long; see the price; send it. */
export function PromoteForm({
  farm,
  products,
  counties,
  settings,
  nextStarts,
}: {
  farm: { id: string; county_code: number; county_name: string; verified: boolean; isVet: boolean };
  products: { id: string; name: string }[];
  counties: { code: number; name: string }[];
  settings: AdSettings;
  /** When a spot is next free, per placement, for the farm's county (ISO) or null when free now. */
  nextStarts: Partial<Record<AdPlacement, string | null>>;
}) {
  const t = useTranslations('ads');
  const format = useFormatter();
  const router = useRouter();
  const [placement, setPlacement] = useState<AdPlacement>('sponsored_farm');
  const [listing, setListing] = useState(products[0]?.id ?? '');
  const [county, setCounty] = useState(farm.county_code);
  const [headline, setHeadline] = useState('');
  const [weeks, setWeeks] = useState(1);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [pending, start] = useTransition();

  const adCounty = placement === 'prices_banner' ? county : farm.county_code;
  const week = settings.placements[placement].week[settings.busyCounties.includes(adCounty) ? 0 : 1];
  const pct = farm.verified ? settings.verifiedDiscountPct : 0;
  const total = Math.max(1, Math.round((week * weeks * (100 - pct)) / 100));
  const blocked =
    (placement === 'vet_spotlight' && !farm.isVet) ||
    (placement === 'sponsored_product' && products.length === 0) ||
    settings.placements[placement].slots === 0;
  const next = placement === 'prices_banner' && county !== farm.county_code ? undefined : nextStarts[placement];

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError('');
        setDone('');
        start(async () => {
          const r = await requestAd(farm.id, {
            placement,
            weeks,
            listingId: placement === 'sponsored_product' ? listing : null,
            county: placement === 'prices_banner' ? county : null,
            headline: placement === 'prices_banner' || placement === 'vet_spotlight' ? headline : null,
          });
          if (!r.ok) {
            setError(r.detail ?? r.error);
            return;
          }
          setHeadline('');
          setDone(r.data.status === 'awaiting_review' ? t('sentForReview') : '');
          router.refresh();
        });
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-bold">{t('where')}</legend>
        {PLACEMENTS.map((p) => {
          const price = settings.placements[p].week[settings.busyCounties.includes(farm.county_code) ? 0 : 1];
          const off = (p === 'vet_spotlight' && !farm.isVet) || settings.placements[p].slots === 0;
          return (
            <label
              key={p}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border bg-surface p-3.5 ${placement === p ? 'border-sprout-deep shadow-[inset_0_0_0_1px_var(--color-sprout-deep)]' : 'border-line'} ${off ? 'opacity-60' : ''}`}
            >
              <input
                type="radio"
                name="placement"
                className="mt-1 size-5 accent-sprout-deep"
                checked={placement === p}
                onChange={() => setPlacement(p)}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-bold">{t(`placements.${p}.name`)}</span>
                  <span className="text-sm font-semibold tabular-nums text-sprout-deep">{t('perWeek', { price: kes(price) })}</span>
                </span>
                <span className="text-sm text-soil">{t(`placements.${p}.where`, { county: farm.county_name })}</span>
                <span className="text-xs text-soil">
                  {p === 'vet_spotlight' && !farm.isVet ? t('notVet') : t('slots', { n: settings.placements[p].slots })}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="card gap-3">
        {placement === 'sponsored_product' ? (
          products.length ? (
            <>
              <label htmlFor="ad-product" className="text-sm font-bold">
                {t('product')}
              </label>
              <select id="ad-product" value={listing} onChange={(e) => setListing(e.target.value)} className="input">
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <p className="text-sm font-semibold">{t('noProducts')}</p>
          )
        ) : null}

        {placement === 'prices_banner' ? (
          <>
            <label htmlFor="ad-county" className="text-sm font-bold">
              {t('county')}
            </label>
            <select id="ad-county" value={county} onChange={(e) => setCounty(Number(e.target.value))} className="input">
              {counties.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </>
        ) : null}

        {placement === 'prices_banner' || placement === 'vet_spotlight' ? (
          <>
            <label htmlFor="ad-headline" className="text-sm font-bold">
              {placement === 'prices_banner' ? t('headline') : t('headlineOptional')}
            </label>
            <input
              id="ad-headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              maxLength={80}
              required={placement === 'prices_banner'}
              minLength={3}
              placeholder={t('headlineHint')}
              className="input"
            />
          </>
        ) : null}

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-bold">{t('weeks')}</legend>
          <div className="grid grid-cols-4 gap-2">
            {WEEKS.map((w) => (
              <label
                key={w}
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-bold ${weeks === w ? 'border-forest bg-forest text-surface' : 'border-line bg-surface'}`}
              >
                <input type="radio" name="weeks" className="sr-only" checked={weeks === w} onChange={() => setWeeks(w)} />
                {t('weeksN', { n: w })}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
          <span className="font-semibold">{t('total')}</span>
          <span className="text-xl font-extrabold tabular-nums">{kes(total)}</span>
        </div>
        {pct ? <p className="text-sm text-sprout-deep">{t('discount', { pct })}</p> : null}
        {next !== undefined ? (
          <p className="text-sm text-soil">
            {next
              ? t('nextStart', {
                  date: format.dateTime(new Date(next), { day: 'numeric', month: 'short', timeZone: 'Africa/Nairobi' }),
                })
              : t('startsNow')}
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
            {error}
          </p>
        ) : null}
        {done ? (
          <p role="status" className="rounded-xl bg-lime/40 px-3 py-2.5 text-sm font-semibold">
            {done}
          </p>
        ) : null}
        <button type="submit" disabled={pending || blocked} className="btn-primary min-h-12">
          <Icon name="star" size={18} />
          {settings.requireReview ? t('submitReview') : t('submitPay')}
        </button>
      </div>
    </form>
  );
}
