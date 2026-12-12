import { NextResponse, type NextRequest } from 'next/server';
import { bookAccess } from '@/domains/books/queries';
import { getViewer } from '@/lib/auth/viewer';
import { readBookFile, stampedCopy } from '@/lib/book-files';
import { paidContentLocked } from '@/lib/pesi';
import { allow } from '@/lib/rate-limit';

// The whole book, for someone who owns it (or an admin checking it). Every
// page carries the reader's name and phone, so a copy passed around shows
// whose it was. Never cached by shared caches; the reader page keeps its own
// copy on the phone for offline reading.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: 'signed out' }, { status: 401, headers: { 'cache-control': 'no-store' } });
  const book = await bookAccess(viewer, (await params).id);
  if (!book || !(book.owned || book.admin)) {
    return NextResponse.json({ error: 'not yours' }, { status: 403, headers: { 'cache-control': 'no-store' } });
  }
  // Payments on this site are simulated or test-only, so a paid book "bought"
  // here was never paid for: the reader falls back to the free preview.
  if (paidContentLocked && book.price_kes > 0 && !book.admin) {
    return NextResponse.json(
      { error: 'paid books open when real payments start' },
      { status: 403, headers: { 'cache-control': 'no-store' } },
    );
  }
  if (!book.file_path) return NextResponse.json({ error: 'file missing' }, { status: 404, headers: { 'cache-control': 'no-store' } });
  if (!allow(`book-read:${viewer.id}`, 30, 600_000)) {
    return NextResponse.json(
      { error: 'too many downloads, wait a few minutes' },
      { status: 429, headers: { 'cache-control': 'no-store' } },
    );
  }
  const source = await readBookFile(book.file_path);
  if (!source) return NextResponse.json({ error: 'file missing' }, { status: 404, headers: { 'cache-control': 'no-store' } });
  const who = [viewer.fullName, viewer.contactPhone ?? (viewer.phone ? `+${viewer.phone}` : null)].filter(Boolean).join(' · ');
  const pdf = await stampedCopy(source, {
    footer: `Licensed to ${who || viewer.email || 'i12farm reader'} · i12farm.com · do not share`,
    mark: who || 'i12farm',
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': 'inline; filename="book.pdf"',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
