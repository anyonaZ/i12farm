'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon, type IconName } from '@/components/Icon';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { Logo, PinSprout } from '@/components/Logo';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { Badge, useNavCounts } from '@/components/use-nav-counts';

// Laptop and desktop navigation (the bottom tab bar is for phones). Every item
// stays in the bar, but names only show where they fit, so the bar never runs
// off the screen (it used to push the account button out of view on 1280-1366
// px laptops once signed in, and for admins even at 1920 px):
//   1024-1279 px  icons only (names in a tooltip and for screen readers)
//   1280-1535 px  names for the phone tab bar's items; the rest icons only
//   1536 px +     also your name and the language name
//   1700 px +     every name
// If an unusual mix of items still doesn't fit, the item row scrolls on its own
// instead of widening the page.
type NavKey = 'explore' | 'market' | 'orders' | 'vets' | 'prices' | 'ebooks' | 'inbox' | 'myFarm';
const ITEMS: { href: string; key: NavKey; icon: IconName; primary: boolean }[] = [
  { href: '/', key: 'explore', icon: 'compass', primary: true },
  { href: '/market', key: 'market', icon: 'store', primary: true },
  { href: '/orders', key: 'orders', icon: 'bag', primary: false },
  { href: '/vets', key: 'vets', icon: 'cross', primary: false },
  { href: '/prices', key: 'prices', icon: 'trend', primary: false },
  { href: '/ebooks', key: 'ebooks', icon: 'library', primary: true },
  { href: '/inbox', key: 'inbox', icon: 'inbox', primary: true },
  { href: '/my-farm', key: 'myFarm', icon: 'sprout', primary: true },
];

const itemClass = (active: boolean, primary: boolean) =>
  `inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold ${
    primary ? 'xl:gap-2 xl:px-3.5' : 'min-[1700px]:gap-2 min-[1700px]:px-3.5'
  } ${active ? 'bg-sprout/15 text-sprout-deep' : 'text-soil hover:bg-mint hover:text-forest'}`;
const labelClass = (primary: boolean) => (primary ? 'sr-only xl:not-sr-only' : 'sr-only min-[1700px]:not-sr-only');

export function TopNav({ viewer }: { viewer: { name: string; admin: boolean; partner: boolean } | null }) {
  const pathname = usePathname();
  const t = useTranslations();
  const counts = useNavCounts();

  return (
    <header className="sticky top-0 z-40 hidden h-16 border-b border-line bg-surface/95 backdrop-blur lg:block">
      <div className="mx-auto flex h-full max-w-[1760px] items-center gap-4 px-6 xl:gap-6">
        <Link href="/" aria-label="i12farm" className="shrink-0">
          <Logo />
        </Link>
        <nav
          aria-label={t('nav.mainLabel')}
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ITEMS.map(({ href, key, icon, primary }) => {
            const active = href === '/' ? pathname === '/' || pathname.startsWith('/f/') : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                title={t(`nav.${key}`)}
                aria-current={active ? 'page' : undefined}
                className={itemClass(active, primary)}
              >
                <span className="relative">
                  <Icon name={icon} size={18} />
                  <Badge n={counts[key as keyof typeof counts]} label={t('nav.badge', { n: counts[key as keyof typeof counts] ?? 0 })} />
                </span>
                <span className={labelClass(primary)}>{t(`nav.${key}`)}</span>
              </Link>
            );
          })}
          {viewer?.partner ? (
            <Link
              href="/partner"
              title={t('nav.partner')}
              aria-current={pathname.startsWith('/partner') ? 'page' : undefined}
              className={itemClass(pathname.startsWith('/partner'), false)}
            >
              <Icon name="chart" size={18} />
              <span className={labelClass(false)}>{t('nav.partner')}</span>
            </Link>
          ) : null}
          {viewer?.admin ? (
            <Link
              href="/admin"
              title={t('myFarmPlus.admin')}
              aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
              className={itemClass(pathname.startsWith('/admin'), false)}
            >
              <Icon name="shield" size={18} />
              <span className={labelClass(false)}>{t('myFarmPlus.admin')}</span>
            </Link>
          ) : null}
        </nav>
        {viewer ? null : (
          // Signed-in farmers pin from My Farm; this would crowd the bar.
          <Link
            href="/my-farm/new"
            className="hidden h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line px-4 text-sm font-semibold text-forest hover:bg-mint min-[1700px]:inline-flex"
          >
            <PinSprout size={20} />
            {t('wizard.pinTitle')}
          </Link>
        )}
        <span className="shrink-0">
          <ThemeSwitch variant="compact" inNav />
        </span>
        <span className="shrink-0">
          <LanguageSwitch inNav />
        </span>
        {viewer ? (
          <Link
            href="/account"
            title={viewer.name}
            className="inline-flex h-10 max-w-48 shrink-0 items-center gap-2 rounded-full bg-mint px-3 text-sm font-semibold"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-lime">
              {viewer.name.trim().charAt(0).toUpperCase() || '?'}
            </span>
            <span className="hidden truncate 2xl:inline">{viewer.name}</span>
          </Link>
        ) : (
          <Link href="/sign-in" className="btn-primary h-10 min-h-10 w-auto shrink-0 px-5 text-sm">
            {t('auth.signInButton')}
          </Link>
        )}
      </div>
    </header>
  );
}
