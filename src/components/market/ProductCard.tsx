'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CartStepper } from '@/components/cart/CartStepper';
import { FarmCover } from '@/components/farm/FarmCover';
import { Icon } from '@/components/Icon';
import { useAdTracking } from '@/components/ads/AdTracker';
import { formatQty, kes } from '@/lib/format';

export interface ProductCardItem {
  id: string;
  farm: { id: string; slug: string; name: string };
  name: string;
  category: string | undefined;
  coverPath: string | null;
  verified: boolean;
  place: string;
  type: 'produce' | 'livestock' | 'input' | 'service' | 'experience';
  unit: string;
  price: number | null;
  wasPrice: number | null;
  trending: boolean;
  sponsored: boolean;
  belowMedian: boolean;
  quantity: number | null;
  distanceKm: number | null;
  rating: number | null;
  reviews: number;
  mine: boolean;
  adId?: string | null;
}

// One product on the Market: farm photo (or generated cover), labels, price per
// unit, the farm it comes from, and Add to cart. Sponsored shows only when the
// card sits in a paid slot (`slot`), so the label always means "this spot is an ad".
export function ProductCard({ p, slot = false, compact = false }: { p: ProductCardItem; slot?: boolean; compact?: boolean }) {
  const t = useTranslations();
  const unitName = t.has(`units.${p.unit}`) ? t(`units.${p.unit}` as never) : p.unit;
  const href = `/f/${p.farm.slug}#l-${p.id}`;
  const off = p.wasPrice && p.price ? Math.round((1 - p.price / p.wasPrice) * 100) : 0;
  const canAdd = !p.mine && p.price !== null && (p.quantity === null || p.quantity > 0);
  const ad = useAdTracking<HTMLElement>(slot ? p.adId : null, p.farm.id);

  return (
    <article
      ref={ad.ref}
      onClickCapture={ad.onClickCapture}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-surface ${
        slot ? 'border-lime/70 shadow-[0_0_0_1px_var(--color-lime)]' : 'border-line'
      } ${compact ? 'w-44 shrink-0 snap-start sm:w-52' : ''}`}
    >
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-mint" tabIndex={-1} aria-hidden="true">
        <FarmCover
          id={p.farm.id}
          name={p.farm.name}
          category={p.category}
          coverPath={p.coverPath}
          sizes="(max-width: 640px) 50vw, 260px"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <span className="absolute left-2 top-2 flex flex-wrap gap-1">
          {slot ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-lime">
              <Icon name="megaphone" size={12} />
              {t('featured.badge')}
            </span>
          ) : null}
          {off >= 10 ? (
            <span className="rounded-full bg-[#C2410C] px-2 py-0.5 text-[11px] font-bold text-white">{t('market.off', { pct: off })}</span>
          ) : null}
          {p.trending ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface/95 px-2 py-0.5 text-[11px] font-bold text-forest">
              <Icon name="trend" size={12} />
              {t('market.trendingBadge')}
            </span>
          ) : null}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 font-bold leading-snug">
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            {p.name}
          </Link>
        </h3>
        <p className="flex min-w-0 items-center gap-1 text-xs text-soil">
          <span className="truncate">{p.farm.name}</span>
          {p.verified ? (
            <span className="shrink-0 text-sprout-text" title={t('farm.verified')}>
              <Icon name="badge" size={14} />
              <span className="sr-only">{t('farm.verified')}</span>
            </span>
          ) : null}
        </p>
        <p className="truncate text-xs text-soil">
          {p.place}
          {p.distanceKm !== null
            ? ` · ${t('market.km', { n: p.distanceKm < 10 ? p.distanceKm.toFixed(1) : Math.round(p.distanceKm) })}`
            : ''}
          {p.rating !== null && p.reviews > 0 ? (
            <>
              {' · '}
              <span className="font-semibold text-forest">★ {p.rating}</span>
            </>
          ) : null}
        </p>

        <div className="mt-auto flex flex-col items-start gap-2 pt-2">
          <div className="min-w-0">
            {p.price !== null ? (
              <>
                <p className="leading-tight">
                  <span className="font-extrabold tabular-nums">{kes(p.price)}</span>
                  <span className="text-xs text-soil"> / {unitName}</span>
                </p>
                {off >= 10 ? <p className="text-xs tabular-nums text-soil line-through">{kes(p.wasPrice)}</p> : null}
                {p.belowMedian && off < 10 ? <p className="text-[11px] font-semibold text-sprout-text">{t('market.belowMedian')}</p> : null}
                {p.quantity !== null && p.quantity > 0 && p.quantity <= 5 ? (
                  <p className="text-[11px] font-semibold text-danger">{t('cart.left', { n: formatQty(p.quantity) })}</p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-soil">{t('farm.onRequest')}</p>
            )}
          </div>
          <div className="relative z-10">
            {p.mine ? (
              <span className="rounded-full bg-mint px-2.5 py-1 text-xs font-bold text-soil">{t('market.yours')}</span>
            ) : canAdd ? (
              <CartStepper
                farm={p.farm}
                listing={{
                  id: p.id,
                  title: p.name,
                  unit: unitName,
                  price: p.price!,
                  max: p.quantity,
                  booking: p.type === 'experience',
                }}
              />
            ) : p.price !== null ? (
              <span className="rounded-full bg-mint px-2.5 py-1 text-xs font-bold text-soil">{t('cart.soldOut')}</span>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
