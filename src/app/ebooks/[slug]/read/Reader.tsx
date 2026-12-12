'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { track } from '@/lib/analytics/track';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

// Books opened while online are kept on the phone (Cache Storage) so they
// open again without data. The cache name has no version suffix, so a new
// service worker doesn't throw books away; signing out clears it
// (Clear-Site-Data on /auth/sign-out). Keys carry the reader's id, so on a
// shared phone one person's copy is never shown to another.
const BOOK_CACHE = 'i12farm-books';
const ZOOMS = [1, 1.25, 1.5, 2];

type Status = 'loading' | 'ready' | 'offline-missing' | 'error';

async function loadBytes(
  bookId: string,
  mode: 'full' | 'preview',
  userId: string | null,
  version: string,
): Promise<{ bytes: ArrayBuffer; saved: boolean } | null> {
  const url = mode === 'full' ? `/api/books/${bookId}/read` : `/api/books/${bookId}/preview`;
  const key = userId ? `/__books/${userId}/${bookId}?v=${version}` : null;
  const store = key && 'caches' in window ? await caches.open(BOOK_CACHE).catch(() => null) : null;
  try {
    const response = await fetch(url, { cache: mode === 'full' ? 'no-store' : 'default', credentials: 'same-origin' });
    if (response.ok) {
      const bytes = await response.arrayBuffer();
      if (store && key) {
        // Keep only the newest copy of this book for this reader.
        for (const old of await store.keys()) {
          if (new URL(old.url).pathname === `/__books/${userId}/${bookId}`) await store.delete(old);
        }
        await store.put(key, new Response(bytes.slice(0), { headers: { 'content-type': 'application/pdf' } })).catch(() => undefined);
      }
      return { bytes, saved: Boolean(store) };
    }
    if (response.status === 401 || response.status === 403) return null;
  } catch {
    // offline: fall through to the saved copy
  }
  if (store && userId) {
    const cached =
      (key && (await store.match(key))) ||
      (await store.keys().then(async (keys) => {
        const hit = keys.find((k) => new URL(k.url).pathname === `/__books/${userId}/${bookId}`);
        return hit ? store.match(hit) : undefined;
      }));
    if (cached) return { bytes: await cached.arrayBuffer(), saved: true };
  }
  throw new Error('offline');
}

export function Reader({
  bookId,
  mode,
  userId,
  buyHref,
  version,
}: {
  bookId: string;
  mode: 'full' | 'preview';
  userId: string | null;
  buyHref: string | null;
  version: string;
}) {
  const t = useTranslations('ebooks');
  const [status, setStatus] = useState<Status>('loading');
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(1.414);
  const [zoom, setZoom] = useState(0);
  const [current, setCurrent] = useState(1);
  const [saved, setSaved] = useState(false);
  const [width, setWidth] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rendered = useRef(new Map<number, { cancel: () => void }>());
  const restored = useRef(false);
  const progressKey = `i12f-book-page:${bookId}:${mode}`;

  // Open the PDF.
  useEffect(() => {
    let cancelled = false;
    let loading: { destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        const got = await loadBytes(bookId, mode, userId, version);
        if (cancelled) return;
        if (!got) {
          setStatus('error');
          return;
        }
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = `/vendor/pdfjs/pdf.worker-${pdfjs.version}.mjs`;
        const task = pdfjs.getDocument({
          data: new Uint8Array(got.bytes),
          standardFontDataUrl: '/vendor/pdfjs/standard_fonts/',
          cMapUrl: '/vendor/pdfjs/cmaps/',
          cMapPacked: true,
        });
        loading = task;
        const opened = await task.promise;
        if (cancelled) return;
        const first = await opened.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        setRatio(vp.height / vp.width);
        setDoc(opened);
        setSaved(got.saved && mode === 'full');
        setStatus('ready');
        // Keep this page on the phone too, so the book reopens offline.
        if (mode === 'full') navigator.serviceWorker?.controller?.postMessage({ type: 'keep-reader-page', url: window.location.href });
        track(mode === 'full' ? 'book.opened' : 'book.preview_opened', { book: bookId, pages: opened.numPages });
      } catch (error) {
        if (!cancelled) setStatus((error as Error).message === 'offline' ? 'offline-missing' : 'error');
      }
    })();
    return () => {
      cancelled = true;
      void loading?.destroy();
    };
  }, [bookId, mode, userId, version]);

  // Track the column width so pages fit the screen.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const pageWidth = Math.max(240, Math.round(width * ZOOMS[zoom]));

  const renderPage = useCallback(
    async (n: number) => {
      if (!doc || rendered.current.has(n)) return;
      const holder = pageRefs.current[n - 1];
      if (!holder) return;
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewport = page.getViewport({ scale: (pageWidth / base.width) * dpr });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-hidden', 'true');
      const task = page.render({ canvas, viewport });
      rendered.current.set(n, task);
      try {
        await task.promise;
        holder.replaceChildren(canvas);
      } catch {
        rendered.current.delete(n);
      }
    },
    [doc, pageWidth],
  );

  // Draw pages as they come near the screen; drop far-away ones to save memory.
  useEffect(() => {
    if (!doc || !width) return;
    for (const task of rendered.current.values()) task.cancel();
    rendered.current.clear();
    pageRefs.current.forEach((el) => el?.replaceChildren());
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const n = Number((e.target as HTMLElement).dataset.page);
          if (e.isIntersecting) void renderPage(n);
          else if (rendered.current.has(n) && Math.abs(n - current) > 6) {
            rendered.current.get(n)?.cancel();
            rendered.current.delete(n);
            (e.target as HTMLElement).replaceChildren();
          }
        }
      },
      { rootMargin: '150% 0px' },
    );
    pageRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
    // `current` is read for clean-up distance only; re-running on every page turn would redraw everything.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, width, renderPage]);

  // Which page is in view (for "Page x of n" and to reopen where the reader stopped).
  useEffect(() => {
    if (!doc) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const n = Number((visible.target as HTMLElement).dataset.page);
        setCurrent(n);
        if (restored.current) localStorage.setItem(progressKey, String(n));
      },
      { threshold: [0.25, 0.5, 0.75] },
    );
    pageRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [doc, progressKey]);

  // Reopen at the last page read.
  useEffect(() => {
    if (!doc || !width || restored.current) return;
    const last = Number(localStorage.getItem(progressKey) ?? 1);
    restored.current = true;
    if (last > 1 && last <= doc.numPages) {
      requestAnimationFrame(() => pageRefs.current[last - 1]?.scrollIntoView({ block: 'start' }));
    }
  }, [doc, width, progressKey]);

  const total = doc?.numPages ?? 0;
  const goTo = (n: number) => pageRefs.current[Math.min(Math.max(n, 1), total) - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="flex flex-col gap-3">
      {status === 'loading' ? (
        <p role="status" className="flex items-center gap-2 px-2 py-10 text-soil">
          <span className="size-4 animate-spin rounded-full border-2 border-line border-t-sprout-deep" />
          {t('opening')}
        </p>
      ) : null}
      {status === 'offline-missing' ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {t('offlineMissing')}
        </p>
      ) : null}
      {status === 'error' ? (
        <p role="alert" className="rounded-xl bg-amber/15 px-3 py-2.5 text-sm font-semibold">
          {t('openFailed')}
        </p>
      ) : null}

      {status === 'ready' && saved ? (
        <p className="flex items-center gap-1.5 px-2 text-xs font-semibold text-sprout-deep">
          <Icon name="check" size={14} />
          {t('savedOffline')}
        </p>
      ) : null}

      <div ref={wrap} className="overflow-x-auto">
        <div className="mx-auto flex flex-col gap-3" style={{ width: pageWidth || undefined }}>
          {Array.from({ length: total }, (_, i) => (
            <div
              key={i}
              data-page={i + 1}
              ref={(el) => {
                pageRefs.current[i] = el;
              }}
              aria-label={t('pageN', { n: i + 1 })}
              className="w-full overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-line"
              style={{ aspectRatio: `1 / ${ratio}` }}
            />
          ))}
        </div>
      </div>

      {status === 'ready' && buyHref ? (
        <div className="mx-2 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <p className="font-bold">{t('previewEnd')}</p>
          <Link href={buyHref} className="btn-primary min-h-12">
            {t('getFullBook')}
          </Link>
        </div>
      ) : null}

      {status === 'ready' ? (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-3 lg:bottom-4">
          <div className="flex items-center gap-1 rounded-full border border-line bg-surface/95 p-1 shadow-lg backdrop-blur">
            <button
              type="button"
              aria-label={t('prevPage')}
              className="grid size-10 place-items-center rounded-full"
              onClick={() => goTo(current - 1)}
            >
              <Icon name="back" size={18} />
            </button>
            <span className="min-w-20 text-center text-sm font-bold tabular-nums" aria-live="polite">
              {t('pageOf', { n: current, total })}
            </span>
            <button
              type="button"
              aria-label={t('nextPage')}
              className="grid size-10 rotate-180 place-items-center rounded-full"
              onClick={() => goTo(current + 1)}
            >
              <Icon name="back" size={18} />
            </button>
            <span className="mx-1 h-6 w-px bg-line" />
            <button
              type="button"
              aria-label={t('zoomOut')}
              disabled={zoom === 0}
              className="grid size-10 place-items-center rounded-full disabled:opacity-40"
              onClick={() => setZoom((z) => Math.max(0, z - 1))}
            >
              <Icon name="minus" size={18} />
            </button>
            <button
              type="button"
              aria-label={t('zoomIn')}
              disabled={zoom === ZOOMS.length - 1}
              className="grid size-10 place-items-center rounded-full disabled:opacity-40"
              onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))}
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
