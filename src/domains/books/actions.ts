'use server';

import { revalidatePath } from 'next/cache';
import { getViewer } from '@/lib/auth/viewer';
import { recordEvent } from '@/lib/analytics/server';
import { dbMessage, withUser } from '@/lib/db';
import { toInternational } from '@/lib/phone';
import { deleteBookFile } from '@/lib/book-files';
import { requestBookPayment, simulateBookPayment } from '@/domains/orders/payments';
import { paidContentLocked } from '@/lib/pesi';

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string; detail?: string };
const UUID_RE = /^[0-9a-f-]{36}$/;

/** "Get this book": free books go straight to the shelf; paid ones get a purchase waiting for M-Pesa. */
export async function getBook(bookId: string): Promise<Result<{ id: string; amount: number; status: string }>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  if (!UUID_RE.test(bookId)) return { ok: false, error: 'notFound' };
  try {
    if (paidContentLocked && !viewer.roles.includes('admin')) {
      const [book] = await withUser(
        viewer.id,
        (tx) => tx<{ price_kes: number }[]>`select price_kes from public.books where id = ${bookId}`,
      );
      if (book && book.price_kes > 0) return { ok: false, error: 'demoPaid' };
    }
    const row = await withUser(viewer.id, async (tx) => {
      const [r] = await tx<{ id: string; amount_kes: number; status: string }[]>`
        select id, amount_kes, status from public.request_book(${bookId})`;
      if (r.status === 'paid') {
        await recordEvent(tx, {
          name: 'book.added',
          userId: viewer.id,
          properties: { book: bookId, amount: r.amount_kes },
          path: '/ebooks',
        });
      }
      return r;
    });
    if (row.status === 'paid') revalidatePath('/ebooks');
    return { ok: true, data: { id: row.id, amount: row.amount_kes, status: row.status } };
  } catch (error) {
    return { ok: false, error: 'db', detail: dbMessage(error) };
  }
}

export async function payBook(purchaseId: string, phone: string): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  const intl = toInternational(phone);
  if (!intl) return { ok: false, error: 'phone' };
  const pay = await requestBookPayment(viewer.id, purchaseId, intl);
  return pay.ok ? { ok: true, data: undefined } : { ok: false, error: pay.error, detail: pay.detail };
}

export async function simulateBook(purchaseId: string, outcome: 'success' | 'cancel'): Promise<Result<{ state: string }>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  const state = await simulateBookPayment(viewer.id, purchaseId, outcome);
  revalidatePath('/ebooks');
  return { ok: true, data: { state } };
}

// ---------------------------------------------------------------------------
// Admin → Books. RLS lets only admins write books; files go through
// /api/admin/books/[id]/(file|cover).
// ---------------------------------------------------------------------------
export interface BookInput {
  title: string;
  author: string;
  slug: string;
  description: string;
  shelf: string | null;
  language: 'en' | 'sw';
  price_kes: number;
  preview_pages: number;
}

function clean(input: BookInput): BookInput | string {
  const title = input.title.trim();
  const author = input.author.trim();
  const slug = (input.slug.trim() || title)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '');
  if (title.length < 2) return 'title';
  if (author.length < 2) return 'author';
  if (!slug) return 'slug';
  const price = Math.round(Number(input.price_kes));
  if (!Number.isFinite(price) || price < 0 || price > 100000) return 'price';
  const preview = Math.round(Number(input.preview_pages));
  if (!Number.isFinite(preview) || preview < 0 || preview > 50) return 'preview';
  return {
    title,
    author,
    slug,
    description: input.description.trim().slice(0, 3000),
    shelf: input.shelf || null,
    language: input.language === 'sw' ? 'sw' : 'en',
    price_kes: price,
    preview_pages: preview,
  };
}

export async function saveBook(id: string | null, input: BookInput): Promise<Result<{ id: string }>> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  const v = clean(input);
  if (typeof v === 'string') return { ok: false, error: v };
  if (id && !UUID_RE.test(id)) return { ok: false, error: 'notFound' };
  try {
    const [row] = await withUser(viewer.id, (tx) =>
      id
        ? tx<{ id: string }[]>`
          update public.books set title = ${v.title}, author = ${v.author}, slug = ${v.slug}, description = ${v.description || null},
                 shelf = ${v.shelf}, language = ${v.language}, price_kes = ${v.price_kes}, preview_pages = ${v.preview_pages}
          where id = ${id} returning id`
        : tx<{ id: string }[]>`
          insert into public.books (title, author, slug, description, shelf, language, price_kes, preview_pages, created_by)
          values (${v.title}, ${v.author}, ${v.slug}, ${v.description || null}, ${v.shelf}, ${v.language}, ${v.price_kes},
                  ${v.preview_pages}, ${viewer.id})
          returning id`,
    );
    if (!row) return { ok: false, error: 'notFound' };
    revalidatePath('/ebooks');
    revalidatePath('/admin');
    return { ok: true, data: { id: row.id } };
  } catch (error) {
    const e = error as { code?: string; constraint_name?: string };
    if (e.code === '23505') return { ok: false, error: 'slugTaken' };
    return { ok: false, error: 'db', detail: dbMessage(error) };
  }
}

export async function setBookStatus(id: string, status: 'draft' | 'published' | 'hidden'): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  if (!UUID_RE.test(id) || !['draft', 'published', 'hidden'].includes(status)) return { ok: false, error: 'notFound' };
  try {
    const [row] = await withUser(
      viewer.id,
      (tx) => tx<{ id: string }[]>`
      update public.books set status = ${status},
             published_at = case when ${status} = 'published' then coalesce(published_at, now()) else published_at end
      where id = ${id} returning id`,
    );
    if (!row) return { ok: false, error: 'notFound' };
    revalidatePath('/ebooks');
    revalidatePath('/admin');
    return { ok: true, data: undefined };
  } catch (error) {
    const e = error as { code?: string };
    if (e.code === '23514') return { ok: false, error: 'needsFile' };
    return { ok: false, error: 'db', detail: dbMessage(error) };
  }
}

/** Only a book nobody has got yet can be deleted; otherwise hide it, so readers keep it. */
export async function deleteBook(id: string): Promise<Result> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: 'signedOut' };
  if (!UUID_RE.test(id)) return { ok: false, error: 'notFound' };
  try {
    const row = await withUser(viewer.id, async (tx) => {
      const [b] = await tx<{ file_path: string | null; cover_path: string | null; readers: number }[]>`
        select file_path, cover_path,
               (select count(*)::int from public.book_purchases p where p.book_id = b.id and p.status = 'paid') as readers
        from public.books b where b.id = ${id}`;
      if (!b) return null;
      if (b.readers > 0) return { ...b, kept: true };
      await tx`delete from public.books where id = ${id}`;
      return { ...b, kept: false };
    });
    if (!row) return { ok: false, error: 'notFound' };
    if (row.kept) return { ok: false, error: 'hasReaders' };
    await deleteBookFile(row.file_path);
    await deleteBookFile(row.cover_path);
    revalidatePath('/ebooks');
    revalidatePath('/admin');
    return { ok: true, data: undefined };
  } catch (error) {
    return { ok: false, error: 'db', detail: dbMessage(error) };
  }
}
