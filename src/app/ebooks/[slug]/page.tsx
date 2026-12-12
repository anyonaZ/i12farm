import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { BookCover } from '@/components/books/BookCover';
import { Icon } from '@/components/Icon';
import { getBookBySlug, waitingPurchase } from '@/domains/books/queries';
import { listCategoryGroups } from '@/domains/reference/queries';
import { getViewer } from '@/lib/auth/viewer';
import { kes } from '@/lib/format';
import { paidContentLocked, pesiMode } from '@/lib/pesi';
import { displayPhone } from '@/lib/phone';
import type { Locale } from '@/i18n/config';
import { BuyBook } from './BuyBook';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const book = await getBookBySlug(null, (await params).slug).catch(() => null);
  if (!book) return { title: (await getTranslations('titles'))('ebooks') };
  return {
    title: book.title,
    description: (book.description ?? '').slice(0, 160) || book.author,
    openGraph: { title: `${book.title} · i12farm`, description: book.author, images: book.cover ? [book.cover] : undefined },
  };
}

export default async function BookPage({ params }: Params) {
  const { slug } = await params;
  const viewer = await getViewer();
  const book = await getBookBySlug(viewer, slug);
  if (!book || (book.status !== 'published' && !book.owned && !viewer?.roles.includes('admin'))) notFound();
  const t = await getTranslations('ebooks');
  const locale = (await getLocale()) as Locale;
  const [groups, waiting] = await Promise.all([
    listCategoryGroups(locale).then((g) => g ?? []),
    viewer && !book.owned && book.price_kes > 0 ? waitingPurchase(viewer, book.id) : Promise.resolve(null),
  ]);
  // Demo or test payments: paid books can't be bought or opened in full yet.
  const locked = paidContentLocked && book.price_kes > 0 && !viewer?.roles.includes('admin');
  const shelf = groups.find((g) => g.slug === book.shelf)?.name;
  const facts = [shelf, book.pages ? t('pages', { n: book.pages }) : null, book.language === 'sw' ? t('langSw') : t('langEn')].filter(
    Boolean,
  );

  return (
    <main className="mx-auto flex w-full flex-col gap-6 px-4 pb-28 pt-6 lg:max-w-3xl lg:px-8 lg:pb-16">
      <Link href="/ebooks" className="flex w-fit items-center gap-1.5 text-sm font-bold text-soil">
        <Icon name="back" size={18} />
        {t('title')}
      </Link>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="w-40 shrink-0 self-center sm:w-48 sm:self-start">
          <BookCover title={book.title} cover={book.cover} shelf={book.shelf} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            <h1 className="text-2xl font-extrabold leading-tight">{book.title}</h1>
            <p className="text-soil">{t('by', { author: book.author })}</p>
          </div>
          <p className="text-sm text-soil">{facts.join(' · ')}</p>
          {book.status !== 'published' ? (
            <p className="w-fit rounded-full bg-amber/20 px-3 py-1 text-xs font-bold">{t(`status.${book.status}`)}</p>
          ) : null}
          <p className="text-xl font-extrabold">
            {book.owned && !locked ? t('owned') : book.price_kes === 0 ? t('free') : kes(book.price_kes)}
          </p>

          {locked ? (
            <p className="rounded-2xl bg-amber/15 px-4 py-3 text-sm font-semibold">{t('demoLocked')}</p>
          ) : book.owned ? (
            <Link href={`/ebooks/${book.slug}/read`} className="btn-primary min-h-12">
              <Icon name="book" size={18} />
              {t('read')}
            </Link>
          ) : viewer ? (
            <BuyBook
              bookId={book.id}
              slug={book.slug}
              price={book.price_kes}
              defaultPhone={displayPhone(viewer.contactPhone ?? (viewer.phone ? '+' + viewer.phone : ''))}
              simulate={pesiMode === 'simulate'}
              waiting={waiting}
            />
          ) : (
            <Link href={`/sign-in?next=${encodeURIComponent(`/ebooks/${book.slug}`)}`} className="btn-primary min-h-12">
              {t('signInToGet')}
            </Link>
          )}
          {(!book.owned || locked) && book.preview_pages > 0 ? (
            <Link href={`/ebooks/${book.slug}/read?preview=1`} className="btn-secondary min-h-11">
              {t('preview', { n: book.preview_pages })}
            </Link>
          ) : null}
          {!book.owned ? <p className="text-xs text-soil">{t('licenceNote')}</p> : null}
        </div>
      </div>
      {book.description ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{t('about')}</h2>
          <p className="whitespace-pre-line leading-relaxed">{book.description}</p>
        </section>
      ) : null}
    </main>
  );
}
