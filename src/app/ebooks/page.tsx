import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { CATEGORY_ICON, Icon } from '@/components/Icon';
import { listCategoryGroups } from '@/domains/reference/queries';
import { titled } from '@/lib/titles';
import type { Locale } from '@/i18n/config';

export const generateMetadata = titled('ebooks', { robots: { index: false } });

// Ebooks: farming guides to read inside the app. The library itself (buying,
// reading, downloads) is a later step on the roadmap; for now this page says
// what is coming, shelved by the same groups as the farm categories.
export default async function EbooksPage() {
  const t = await getTranslations('ebooks');
  const locale = (await getLocale()) as Locale;
  const groups = (await listCategoryGroups(locale)) ?? [];
  return (
    <main className="mx-auto flex w-full flex-col gap-6 px-4 pb-28 pt-8 lg:max-w-3xl lg:px-8 lg:pb-16">
      <header className="flex flex-col gap-2">
        <span className="grid size-14 place-items-center rounded-2xl bg-mint text-sprout-deep">
          <Icon name="library" size={30} />
        </span>
        <h1 className="text-3xl font-extrabold">{t('title')}</h1>
        <p className="text-soil">{t('intro')}</p>
        <p className="w-fit rounded-full bg-lime/40 px-3 py-1 text-sm font-bold text-forest">{t('comingSoon')}</p>
      </header>
      {groups.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{t('shelves')}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.slug} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <Icon name={CATEGORY_ICON[g.slug] ?? 'book'} size={22} className="shrink-0 text-sprout-deep" />
                <span className="font-semibold">{g.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Link href="/" className="btn-secondary w-auto self-start px-5">
        {t('explore')}
      </Link>
    </main>
  );
}
