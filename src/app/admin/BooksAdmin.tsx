'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { BookCover } from '@/components/books/BookCover';
import { deleteBook, saveBook, setBookStatus, type BookInput } from '@/domains/books/actions';
import type { AdminBook } from '@/domains/books/queries';
import { kes } from '@/lib/format';
import { compressImage } from '@/lib/images';

type Shelf = { slug: string; name: string };

function useRun() {
  const t = useTranslations('adminBooks');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState('');
  const run = (fn: () => Promise<{ ok: boolean; error?: string; detail?: string }>, done?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        setMessage(t('saved'));
        done?.();
      } else {
        setMessage(t.has(`errors.${r.error}`) ? t(`errors.${r.error}`) : (r.detail ?? r.error ?? ''));
      }
      router.refresh();
    });
  return { pending, message, setMessage, run };
}

function BookForm({ book, shelves, onSaved }: { book?: AdminBook; shelves: Shelf[]; onSaved?: (id: string) => void }) {
  const t = useTranslations('adminBooks');
  const [v, setV] = useState<BookInput>({
    title: book?.title ?? '',
    author: book?.author ?? '',
    slug: book?.slug ?? '',
    description: book?.description ?? '',
    shelf: book?.shelf ?? shelves[0]?.slug ?? null,
    language: book?.language ?? 'en',
    price_kes: book?.price_kes ?? 0,
    preview_pages: book?.preview_pages ?? 5,
  });
  const { pending, message, run } = useRun();
  const set = <K extends keyof BookInput>(k: K, value: BookInput[K]) => setV((x) => ({ ...x, [k]: value }));
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await saveBook(book?.id ?? null, v);
          if (r.ok && onSaved) onSaved(r.data.id);
          return r;
        });
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">
        {t('fields.title')}
        <input required minLength={2} maxLength={140} value={v.title} onChange={(e) => set('title', e.target.value)} className="input" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('fields.author')}
        <input required minLength={2} maxLength={100} value={v.author} onChange={(e) => set('author', e.target.value)} className="input" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('fields.slug')}
        <input
          maxLength={80}
          value={v.slug}
          placeholder={t('fields.slugHint')}
          onChange={(e) => set('slug', e.target.value)}
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('fields.shelf')}
        <select value={v.shelf ?? ''} onChange={(e) => set('shelf', e.target.value || null)} className="input">
          {shelves.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
          <option value="">{t('fields.noShelf')}</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('fields.language')}
        <select value={v.language} onChange={(e) => set('language', e.target.value as 'en' | 'sw')} className="input">
          <option value="en">English</option>
          <option value="sw">Kiswahili</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('fields.price')}
        <input
          type="number"
          min={0}
          max={100000}
          step={1}
          inputMode="numeric"
          value={v.price_kes}
          onChange={(e) => set('price_kes', Number(e.target.value))}
          className="input tabular-nums"
        />
        <span className="text-xs font-normal text-soil">{t('fields.priceHint')}</span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('fields.preview')}
        <input
          type="number"
          min={0}
          max={50}
          step={1}
          inputMode="numeric"
          value={v.preview_pages}
          onChange={(e) => set('preview_pages', Number(e.target.value))}
          className="input tabular-nums"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold sm:col-span-2">
        {t('fields.description')}
        <textarea rows={4} maxLength={3000} value={v.description} onChange={(e) => set('description', e.target.value)} className="input" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="btn-primary w-auto px-6">
          {book ? t('save') : t('create')}
        </button>
        {message ? <p className="text-sm font-semibold text-soil">{message}</p> : null}
      </div>
    </form>
  );
}

function Upload({ bookId, kind }: { bookId: string; kind: 'file' | 'cover' }) {
  const t = useTranslations('adminBooks');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function upload(file: File) {
    setBusy(true);
    setMessage(t('uploading'));
    try {
      const body = new FormData();
      if (kind === 'cover') {
        const img = await compressImage(file, 900, 0.8);
        body.set('file', img.blob, 'cover');
      } else {
        body.set('file', file, 'book.pdf');
      }
      const response = await fetch(`/api/admin/books/${bookId}/${kind}`, { method: 'POST', body });
      const json = (await response.json().catch(() => ({}))) as { error?: string; pages?: number };
      setMessage(
        response.ok ? (kind === 'file' ? t('pdfUploaded', { n: json.pages ?? 0 }) : t('saved')) : (json.error ?? t('uploadFailed')),
      );
      router.refresh();
    } catch {
      setMessage(t('uploadFailed'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold">
      {kind === 'file' ? t('uploadPdf') : t('uploadCover')}
      <input
        type="file"
        accept={kind === 'file' ? 'application/pdf,.pdf' : 'image/jpeg,image/png,image/webp'}
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = '';
        }}
        className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-mint file:px-4 file:py-2 file:font-bold file:text-forest"
      />
      {message ? <span className="text-xs font-semibold text-soil">{message}</span> : null}
    </label>
  );
}

function BookRow({ book, shelves }: { book: AdminBook; shelves: Shelf[] }) {
  const t = useTranslations('adminBooks');
  const { pending, message, run } = useRun();
  return (
    <li className="border-t border-line first:border-t-0">
      <details className="group py-3">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <div className="w-12 shrink-0">
            <BookCover title={book.title} cover={book.cover} shelf={book.shelf} compact />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{book.title}</p>
            <p className="truncate text-sm text-soil">
              {[
                book.author,
                book.price_kes === 0 ? t('free') : kes(book.price_kes),
                book.pages ? t('pages', { n: book.pages }) : t('noPdf'),
              ].join(' · ')}
            </p>
            <p className="text-xs text-soil">{t('stats', { sold: book.sold, revenue: kes(book.revenue_kes), readers: book.readers })}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
              book.status === 'published' ? 'bg-lime/50 text-forest' : book.status === 'hidden' ? 'bg-amber/20' : 'bg-mint text-forest'
            }`}
          >
            {t(`status.${book.status}`)}
          </span>
        </summary>
        <div className="mt-4 flex flex-col gap-4 rounded-2xl bg-mint/30 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Upload bookId={book.id} kind="file" />
            <Upload bookId={book.id} kind="cover" />
          </div>
          <BookForm book={book} shelves={shelves} />
          <div className="flex flex-wrap gap-2">
            {book.status !== 'published' ? (
              <button
                type="button"
                disabled={pending || !book.has_file}
                className="btn-primary w-auto px-5"
                onClick={() => run(() => setBookStatus(book.id, 'published'))}
              >
                {t('publish')}
              </button>
            ) : (
              <button
                type="button"
                disabled={pending}
                className="btn-secondary w-auto px-5"
                onClick={() => run(() => setBookStatus(book.id, 'hidden'))}
              >
                {t('hide')}
              </button>
            )}
            <Link href={`/ebooks/${book.slug}`} className="btn-secondary w-auto px-5">
              {t('view')}
            </Link>
            {book.has_file ? (
              <Link href={`/ebooks/${book.slug}/read`} className="btn-secondary w-auto px-5">
                {t('read')}
              </Link>
            ) : null}
            {book.readers === 0 ? (
              <button
                type="button"
                disabled={pending}
                className="btn-secondary w-auto px-5 text-red-700"
                onClick={() => {
                  if (window.confirm(t('confirmDelete', { title: book.title }))) run(() => deleteBook(book.id));
                }}
              >
                {t('delete')}
              </button>
            ) : null}
          </div>
          {!book.has_file ? <p className="text-xs text-soil">{t('needsPdf')}</p> : null}
          {message ? <p className="text-sm font-semibold text-soil">{message}</p> : null}
        </div>
      </details>
    </li>
  );
}

/** Admin → Books: add i12farm's ebooks, upload the PDF and cover, set the price, publish, and see sales. */
export function BooksAdmin({ books, shelves }: { books: AdminBook[]; shelves: Shelf[] }) {
  const t = useTranslations('adminBooks');
  const [adding, setAdding] = useState(false);
  const sold = books.reduce((n, b) => n + b.sold, 0);
  const revenue = books.reduce((n, b) => n + b.revenue_kes, 0);
  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {[
          [t('totalBooks'), String(books.length)],
          [t('totalSold'), String(sold)],
          [t('totalRevenue'), kes(revenue)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-3">
            <p className="text-xs font-semibold text-soil">{label}</p>
            <p className="text-lg font-extrabold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-soil">{t('intro')}</p>
      <div className="rounded-2xl border border-line bg-surface p-4">
        {adding ? (
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">{t('add')}</h2>
            <BookForm shelves={shelves} onSaved={() => setAdding(false)} />
          </div>
        ) : (
          <button type="button" className="btn-primary w-auto px-5" onClick={() => setAdding(true)}>
            {t('add')}
          </button>
        )}
      </div>
      {books.length ? (
        <ul className="rounded-2xl border border-line bg-surface px-4">
          {books.map((b) => (
            <BookRow key={b.id} book={b} shelves={shelves} />
          ))}
        </ul>
      ) : (
        <p className="text-soil">{t('empty')}</p>
      )}
    </section>
  );
}
