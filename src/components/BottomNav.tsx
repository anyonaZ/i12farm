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
  { href: '/inbox', key: 'inbox', icon: InboxIcon },
  { href: '/my-farm', key: 'myFarm', icon: SproutIcon },
] as const;

// One Inbox tab covers messages and orders (a switch on top of both pages).
// Vets, Prices, Account, Insights and Admin are reached from My Farm (Vets and
// Prices also from the Explore chips), so those pages light up My Farm.
const UNDER_INBOX = ['/inbox', '/orders'];
const UNDER_MY_FARM = ['/my-farm', '/vets', '/prices', '/account', '/partner', '/admin'];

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
                : href === '/inbox'
                  ? UNDER_INBOX.some((p) => pathname.startsWith(p))
                  : pathname.startsWith(href);
          const n =
            key === 'inbox'
              ? (counts.inbox ?? 0) + (counts.orders ?? 0)
              : key === 'myFarm'
                ? counts.vets
                : undefined;
          // Open straight on orders when only orders are waiting.
          const to = key === 'inbox' && counts.orders && !counts.inbox ? '/orders' : href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={to}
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

function InboxIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 5h16v14H4z" strokeLinejoin="round" />
      <path d="M4 13h5l1.5 2.5h3L15 13h5" strokeLinejoin="round" />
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
