import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { getBookBySlug } from '@/domains/books/queries';
import { getViewer } from '@/lib/auth/viewer';
import { Reader } from './Reader';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };

export const metadata: Metadata = { robots: { index: false } };

// The in-app reader. The full book needs a purchase; ?preview=1 shows the
// free pages to anyone. The PDF itself is fetched by the Reader (never part
// of this page), so this page holds nothing personal.
export default async function ReadPage({ params, searchParams }: Params) {
  const { slug } = await params;
  const viewer = await getViewer();
  const book = await getBookBySlug(viewer, slug);
  if (!book) notFound();
  const admin = viewer?.roles.includes('admin') ?? false;
  const full = (book.owned || admin) && (await searchParams).preview !== '1';
  if (!full && (book.preview_pages < 1 || (book.status !== 'published' && !admin))) notFound();
  const t = await getTranslations('ebooks');
  return (
    <main className="mx-auto flex w-full flex-col gap-3 px-2 pb-28 pt-3 sm:px-4 lg:max-w-4xl lg:pb-16">
      <div className="flex items-center gap-2 px-2">
        <Link
          href={`/ebooks/${book.slug}`}
          aria-label={t('backToBook')}
          className="grid size-10 shrink-0 place-items-center rounded-full border border-line"
        >
          <Icon name="back" size={18} />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate font-extrabold leading-tight">{book.title}</h1>
          <p className="truncate text-xs text-soil">{full ? book.author : t('previewOf', { n: book.preview_pages })}</p>
        </div>
      </div>
      <Reader
        bookId={book.id}
        mode={full ? 'full' : 'preview'}
        userId={full ? (viewer?.id ?? null) : null}
        buyHref={full ? null : `/ebooks/${book.slug}`}
        version={book.version}
      />
    </main>
  );
}
