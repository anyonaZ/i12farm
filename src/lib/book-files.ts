import 'server-only';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { AwsClient } from 'aws4fetch';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

// Ebook files (PDFs and covers). Unlike farm photos these are PRIVATE: they are
// never served from a public URL. Readers get them through /api/books/…, which
// checks the purchase and stamps every page with the buyer's name and phone.
//
// Storage follows the photo setup (src/lib/media.ts):
//   local  BOOKS_DIR, else beside the site on Hostinger (…/domains/<domain>/books,
//          which deploys never touch), else ./data/books
//   s3     the same bucket as photos, under books/ (keep the bucket private)

export const BOOK_PATH_RE = /^books\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|webp|jpg|png)$/;
export const MAX_BOOK_BYTES = 50_000_000;
export const MAX_COVER_BYTES = 2_000_000;

const driver = (process.env.MEDIA_DRIVER ?? (process.env.S3_BUCKET ? 's3' : 'local')) as 'local' | 's3';
const cwd = process.cwd();
const hostingerSite = cwd.includes('/hbuilds/') ? cwd.slice(0, cwd.indexOf('/hbuilds/')) : null;
const localRoot = resolve(
  /*turbopackIgnore: true*/ process.env.BOOKS_DIR ??
    (hostingerSite ? join(/*turbopackIgnore: true*/ hostingerSite, 'books') : join(/*turbopackIgnore: true*/ cwd, 'data', 'books')),
);

let s3: AwsClient | null = null;
function s3Client(): AwsClient {
  s3 ??= new AwsClient({
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? '',
    service: 's3',
    region: process.env.S3_REGION ?? 'auto',
  });
  return s3;
}
const s3Url = (path: string) => `${(process.env.S3_ENDPOINT ?? '').replace(/\/$/, '')}/${process.env.S3_BUCKET}/${path}`;

function localPath(path: string): string {
  if (!BOOK_PATH_RE.test(path)) throw new Error('bad book path');
  // books/<id>/<file> → <root>/<id>/<file>
  return join(/*turbopackIgnore: true*/ localRoot, path.slice('books/'.length));
}

export async function putBookFile(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
  if (driver === 's3') {
    const response = await s3Client().fetch(s3Url(path), {
      method: 'PUT',
      body: new Uint8Array(bytes).buffer as ArrayBuffer,
      headers: { 'content-type': contentType },
    });
    if (!response.ok) throw new Error(`storage upload failed (${response.status})`);
    return;
  }
  const file = localPath(path);
  await mkdir(/*turbopackIgnore: true*/ dirname(file), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ file, bytes);
}

export async function readBookFile(path: string): Promise<Uint8Array | null> {
  if (!BOOK_PATH_RE.test(path)) return null;
  if (driver === 's3') {
    const response = await s3Client().fetch(s3Url(path));
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  }
  const bytes = await readFile(/*turbopackIgnore: true*/ localPath(path)).catch(() => null);
  return bytes ? new Uint8Array(bytes) : null;
}

export async function deleteBookFile(path: string | null): Promise<void> {
  if (!path || !BOOK_PATH_RE.test(path)) return;
  if (driver === 's3') {
    await s3Client()
      .fetch(s3Url(path), { method: 'DELETE' })
      .catch(() => undefined);
    return;
  }
  await unlink(/*turbopackIgnore: true*/ localPath(path)).catch(() => undefined);
}

export function isPdf(bytes: Uint8Array): boolean {
  return bytes.length > 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

/** Page count, or null when pdf-lib can't open the file (damaged or encrypted). */
export async function countPages(bytes: Uint8Array): Promise<number | null> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    return doc.getPageCount();
  } catch {
    return null;
  }
}

// The standard PDF fonts only cover Latin-1; drop anything else from the stamp.
const latin1 = (s: string) => s.replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();

/**
 * A copy for one reader. `pages` limits it to the first N pages (the free
 * preview). Every page gets a small footer line and a faint diagonal mark, so
 * a shared copy shows whose it was.
 */
export async function stampedCopy(source: Uint8Array, opts: { footer: string; mark: string; pages?: number }): Promise<Uint8Array> {
  const src = await PDFDocument.load(source, { updateMetadata: false });
  let doc = src;
  if (opts.pages != null && opts.pages < src.getPageCount()) {
    doc = await PDFDocument.create();
    const copied = await doc.copyPages(
      src,
      Array.from({ length: opts.pages }, (_, i) => i),
    );
    copied.forEach((p) => doc.addPage(p));
  }
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const footer = latin1(opts.footer);
  const mark = latin1(opts.mark);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.max(6, Math.min(9, width / 70));
    const w = font.widthOfTextAtSize(footer, size);
    page.drawText(footer, { x: Math.max(8, (width - w) / 2), y: 8, size, font, color: rgb(0.35, 0.35, 0.35), opacity: 0.85 });
    const big = Math.min(width, height) / 14;
    const mw = font.widthOfTextAtSize(mark, big);
    const angle = Math.atan2(height, width);
    page.drawText(mark, {
      x: width / 2 - (mw / 2) * Math.cos(angle),
      y: height / 2 - (mw / 2) * Math.sin(angle),
      size: big,
      font,
      rotate: degrees((angle * 180) / Math.PI),
      color: rgb(0.5, 0.5, 0.5),
      opacity: 0.12,
    });
  }
  doc.setProducer('i12farm');
  return doc.save();
}
