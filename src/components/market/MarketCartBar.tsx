'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { cartTotals, useCart } from '@/lib/cart';
import { kes } from '@/lib/format';

// The cart, whichever farm it is from, floating above the tab bar on the Market.
export function MarketCartBar() {
  const t = useTranslations('cart');
  const cart = useCart();
  if (!cart) return null;
  const { items, total } = cartTotals(cart);
  if (items === 0) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6">
      <Link
        href={`/checkout?farm=${encodeURIComponent(cart.farmSlug)}`}
        className="mx-auto flex min-h-14 max-w-md items-center justify-between gap-3 rounded-full bg-ink px-5 text-white shadow-[0_8px_24px_rgba(5,59,43,0.35)]"
      >
        <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold">
          <Icon name="bag" size={18} />
          <span className="truncate">
            {t('items', { n: items })}
            {cart.farmName ? ` · ${cart.farmName}` : ''}
          </span>
        </span>
        <span className="shrink-0 font-extrabold tabular-nums">{t('checkout', { total: kes(total) })}</span>
      </Link>
    </div>
  );
}
