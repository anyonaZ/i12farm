import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { BookCover } from '@/components/books/BookCover';
import { CATEGORY_ICON, Icon } from '@/components/Icon';
import { listBooks, myBooks, type Book } from '@/domains/books/queries';
import { listCategoryGroups } from '@/domains/reference/queries';
import { getViewer } from '@/lib/auth/viewer';
import { isDbConfigured } from '@/lib/db';
import { kes } from '@/lib/format';
import { titled } from '@/lib/titles';
import type { Locale } from '@/i18n/config';

export const generateMetadata = titled('ebooks');

function BookTile({ book, free, owned }: { book: Book; free: string; owned: string }) {
  return (
    <li>
      <Link href={`/ebooks/${book.slug}`} className="flex flex-col gap-1.5">
        <BookCover title={book.title} cover={book.cover} shelf={book.shelf} />
        <span className="line-clamp-2 text-sm font-bold leading-snug">{book.title}</span>
        <span className="truncate text-xs text-soil">{book.author}</span>
        <span className={`text-xs font-bold ${book.owned ? 'text-sprout-deep' : ''}`}>
          {book.owned ? owned : book.price_kes === 0 ? free : kes(book.price_kes)}
        </span>
      </Link>
    </li>
  );
}

// Ebooks: farming guides bought and read inside the app, shelved by the same
// groups as the farm categories. i12farm sells them (admins upload in Admin → Books).
export default async function EbooksPage() {
  const t = await getTranslations('ebooks');
  const locale = (await getLocale()) as Locale;
  const viewer = await getViewer();
  const [groups, books, mine] = await Promise.all([
    listCategoryGroups(locale).then((g) => g ?? []),
    isDbConfigured ? listBooks(viewer).catch(() => []) : Promise.resolve([] as Book[]),
    viewer && isDbConfigured ? myBooks(viewer).catch(() => []) : Promise.resolve([] as Book[]),
  ]);
  const shelves = groups.map((g) => ({ ...g, books: books.filter((b) => b.shelf === g.slug) })).filter((g) => g.books.length > 0);
  const unshelved = books.filter((b) => !b.shelf || !groups.some((g) => g.slug === b.shelf));
  const grid = 'grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5';

  return (
    <main className="mx-auto flex w-full flex-col gap-7 px-4 pb-28 pt-8 lg:max-w-4xl lg:px-8 lg:pb-16">
      <header className="flex flex-col gap-2">
        <span className="grid size-14 place-items-center rounded-2xl bg-mint text-sprout-deep">
          <Icon name="library" size={30} />
        </span>
        <h1 className="text-3xl font-extrabold">{t('title')}</h1>
        <p className="text-soil">{t('intro')}</p>
      </header>

      {mine.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="my-books">
          <h2 id="my-books" className="text-lg font-bold">
            {t('myBooks')}
          </h2>
          <ul className={grid}>
            {mine.map((b) => (
              <BookTile key={b.id} book={b} free={t('free')} owned={t('owned')} />
            ))}
          </ul>
        </section>
      ) : null}

      {books.length === 0 ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
          <p className="w-fit rounded-full bg-lime/40 px-3 py-1 text-sm font-bold text-forest">{t('comingSoon')}</p>
          <p className="text-soil">{t('emptyIntro')}</p>
          {groups.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {groups.map((g) => (
                <li key={g.slug} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <Icon name={CATEGORY_ICON[g.slug] ?? 'book'} size={20} className="shrink-0 text-sprout-deep" />
                  <span className="text-sm font-semibold">{g.name}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <Link href="/" className="btn-secondary w-auto self-start px-5">
            {t('explore')}
          </Link>
        </section>
      ) : (
        <>
          {shelves.map((g) => (
            <section key={g.slug} className="flex flex-col gap-3" aria-labelledby={`shelf-${g.slug}`}>
              <h2 id={`shelf-${g.slug}`} className="flex items-center gap-2 text-lg font-bold">
                <Icon name={CATEGORY_ICON[g.slug] ?? 'book'} size={20} className="text-sprout-deep" />
                {g.name}
              </h2>
              <ul className={grid}>
                {g.books.map((b) => (
                  <BookTile key={b.id} book={b} free={t('free')} owned={t('owned')} />
                ))}
              </ul>
            </section>
          ))}
          {unshelved.length ? (
            <section className="flex flex-col gap-3" aria-labelledby="shelf-other">
              <h2 id="shelf-other" className="text-lg font-bold">
                {t('moreBooks')}
              </h2>
              <ul className={grid}>
                {unshelved.map((b) => (
                  <BookTile key={b.id} book={b} free={t('free')} owned={t('owned')} />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
