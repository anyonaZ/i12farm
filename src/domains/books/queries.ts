import 'server-only';
import { withUser, type Tx } from '@/lib/db';
import type { Viewer } from '@/lib/auth/viewer';

export interface Book {
  id: string;
  slug: string;
  title: string;
  author: string;
  description: string | null;
  shelf: string | null;
  language: 'en' | 'sw';
  pages: number | null;
  preview_pages: number;
  price_kes: number;
  cover: string | null; // URL of the cover, or null for the drawn one
  status: 'draft' | 'published' | 'hidden';
  owned: boolean;
  version: string; // changes whenever the book is edited (new PDF included)
}

const UUID_RE = /^[0-9a-f-]{36}$/;

// Fields every page needs. The cover URL carries updated_at, so a new cover
// is fetched at once while an unchanged one stays cached.
const columns = (tx: Tx, userId: string | null) => tx`
  b.id, b.slug, b.title, b.author, b.description, b.shelf, b.language, b.pages, b.preview_pages, b.price_kes, b.status,
  extract(epoch from b.updated_at)::bigint::text as version,
  case when b.cover_path is null then null
       else '/api/books/' || b.id || '/cover?v=' || extract(epoch from b.updated_at)::bigint end as cover,
  ${userId}::uuid is not null and exists (
    select 1 from public.book_purchases p where p.book_id = b.id and p.buyer_id = ${userId}::uuid and p.status = 'paid') as owned`;

/** Published books, newest first (admins see the same list here; drafts live in Admin → Books). */
export async function listBooks(viewer: Viewer | null): Promise<Book[]> {
  const uid = viewer?.id ?? null;
  return withUser(
    uid,
    (tx) => tx<Book[]>`
    select ${columns(tx, uid)} from public.books b
    where b.status = 'published'
    order by b.published_at desc nulls last, b.created_at desc`,
  );
}

export async function getBookBySlug(viewer: Viewer | null, slug: string): Promise<Book | null> {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const uid = viewer?.id ?? null;
  const [row] = await withUser(uid, (tx) => tx<Book[]>`select ${columns(tx, uid)} from public.books b where b.slug = ${slug}`);
  return row ?? null;
}

/** The reader's shelf: books they bought or took for free. */
export async function myBooks(viewer: Viewer): Promise<Book[]> {
  return withUser(
    viewer.id,
    (tx) => tx<Book[]>`
    select ${columns(tx, viewer.id)} from public.books b
    join public.book_purchases p on p.book_id = b.id and p.buyer_id = ${viewer.id} and p.status = 'paid'
    order by p.paid_at desc nulls last`,
  );
}

export interface BookPurchaseState {
  id: string;
  status: 'awaiting_payment' | 'paid' | 'cancelled';
  amount_kes: number;
  payment: 'requested' | 'succeeded' | 'failed' | 'cancelled' | 'expired' | null;
  payment_desc: string | null;
}

export async function getBookPurchase(viewer: Viewer, id: string): Promise<BookPurchaseState | null> {
  if (!UUID_RE.test(id)) return null;
  const [row] = await withUser(
    viewer.id,
    (tx) => tx<BookPurchaseState[]>`
    select b.id, b.status, b.amount_kes,
           (select x.status::text from public.payments x where x.book_purchase_id = b.id order by x.requested_at desc limit 1) as payment,
           (select x.result_desc from public.payments x where x.book_purchase_id = b.id order by x.requested_at desc limit 1) as payment_desc
    from public.book_purchases b where b.id = ${id} and b.buyer_id = ${viewer.id}`,
  );
  return row ?? null;
}

/** A purchase still waiting for M-Pesa, so the book page can pick up where the reader left off. */
export async function waitingPurchase(viewer: Viewer, bookId: string): Promise<{ id: string; amount_kes: number } | null> {
  const [row] = await withUser(
    viewer.id,
    (tx) => tx<{ id: string; amount_kes: number }[]>`
    select id, amount_kes from public.book_purchases
    where book_id = ${bookId} and buyer_id = ${viewer.id} and status = 'awaiting_payment'
    order by created_at desc limit 1`,
  );
  return row ?? null;
}

export interface AdminBook extends Book {
  has_file: boolean;
  file_bytes: number | null;
  sold: number;
  revenue_kes: number;
  readers: number;
  updated_at: string;
}

export async function adminListBooks(viewer: Viewer): Promise<AdminBook[]> {
  return withUser(
    viewer.id,
    (tx) => tx<AdminBook[]>`
    select ${columns(tx, viewer.id)}, b.file_path is not null as has_file, b.file_bytes, b.updated_at::text as updated_at,
           coalesce(s.sold, 0) as sold, coalesce(s.revenue_kes, 0) as revenue_kes, coalesce(s.readers, 0) as readers
    from public.books b left join public.admin_book_sales() s on s.book_id = b.id
    order by b.created_at desc`,
  );
}

/** Server side only: where a book's files are kept, with the reader's right to it. */
export async function bookAccess(
  viewer: Viewer | null,
  id: string,
): Promise<{
  file_path: string | null;
  cover_path: string | null;
  preview_pages: number;
  status: string;
  title: string;
  price_kes: number;
  owned: boolean;
  admin: boolean;
} | null> {
  if (!UUID_RE.test(id)) return null;
  const [row] = await withUser(
    viewer?.id ?? null,
    (tx) => tx<
      {
        file_path: string | null;
        cover_path: string | null;
        preview_pages: number;
        status: string;
        title: string;
        price_kes: number;
        owned: boolean;
        admin: boolean;
      }[]
    >`
    select b.file_path, b.cover_path, b.preview_pages, b.status, b.title, b.price_kes, public.owns_book(b.id) as owned,
           public.has_role('admin') as admin
    from public.books b where b.id = ${id}`,
  );
  return row ?? null;
}
