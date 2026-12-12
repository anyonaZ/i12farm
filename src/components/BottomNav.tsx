'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { Badge, useNavCounts } from '@/components/use-nav-counts';

const ITEMS = [
  { href: '/', key: 'explore', icon: CompassIcon },
  { href: '/market', key: 'market', icon: MarketIcon },
  { href: '/ebooks', key: 'ebooks', icon: EbooksIcon },
  { href: '/orders', key: 'orders', icon: BagIcon },
  { href: '/my-farm', key: 'myFarm', icon: SproutIcon },
] as const;

// Inbox, Vets, Prices, Account, Insights and Admin are reached from My Farm
// (and Vets/Prices also from the Explore chips), so those tabs light up My Farm
// and its badge carries their unread counts.
const UNDER_MY_FARM = ['/my-farm', '/inbox', '/vets', '/prices', '/account', '/partner', '/admin'];

// Screens where the tab bar would only invite a tap that loses work.
const HIDDEN = [/^\/my-farm\/new/, /^\/my-farm\/[^/]+\/edit/];

export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations('nav');
  const counts = useNavCounts();
  if (HIDDEN.some((r) => r.test(pathname))) return null;

  return (
    <nav
      aria-label={t('mainLabel')}
      className="fixed inset-x-0 bottom-0 z-40 border-t lg:hidden border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-md justify-around">
        {ITEMS.map(({ href, key, icon: Icon }) => {
          const active =
            href === '/'
              ? pathname === '/' || pathname.startsWith('/f/')
              : href === '/my-farm'
                ? UNDER_MY_FARM.some((p) => pathname.startsWith(p))
                : pathname.startsWith(href);
          const n = key === 'myFarm' ? (counts.inbox ?? 0) + (counts.vets ?? 0) : counts[key as keyof typeof counts];
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold min-[400px]:text-xs ${
                  active ? 'text-sprout-deep' : 'text-soil'
                }`}
              >
                <span className={`relative rounded-full px-3 py-1 min-[400px]:px-4 ${active ? 'bg-sprout/15' : ''}`}>
                  <Icon />
                  <Badge n={n} label={t('badge', { n: n ?? 0 })} />
                </span>
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MarketIcon() {
  return <Icon name="store" size={22} />;
}


function EbooksIcon() {
  return <Icon name="library" size={22} />;
}

function CompassIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 8h14l-1.2 12.5H6.2z" strokeLinejoin="round" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" strokeLinecap="round" />
    </svg>
  );
}


function SproutIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 21v-9" strokeLinecap="round" />
      <path d="M12 12c0-4 3-6.5 7-6.5 0 4-3 6.5-7 6.5zM12 14c0-3.4-2.5-5.5-6-5.5 0 3.4 2.6 5.5 6 5.5z" strokeLinejoin="round" />
    </svg>
  );
}
