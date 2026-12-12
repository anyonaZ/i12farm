'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import { Badge, useNavCounts } from '@/components/use-nav-counts';

// Phones have one Inbox tab for both messages and orders; this switch on top of
// both pages moves between them and shows what is new on each side.
export function InboxSwitch() {
  const pathname = usePathname();
  const t = useTranslations();
  const counts = useNavCounts();
  const items = [
    { href: '/inbox', label: t('myFarmPlus.inbox'), icon: 'chat' as const, n: counts.inbox },
    { href: '/orders', label: t('nav.orders'), icon: 'bag' as const, n: counts.orders },
  ];
  return (
    <nav aria-label={t('nav.inbox')} className="grid grid-cols-2 gap-1 rounded-full bg-mint p-1 lg:hidden">
      {items.map(({ href, label, icon, n }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-bold ${
              active ? 'bg-surface text-forest shadow-sm' : 'text-soil'
            }`}
          >
            <span className="relative">
              <Icon name={icon} size={18} />
              <Badge n={n} label={t('nav.badge', { n: n ?? 0 })} />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
