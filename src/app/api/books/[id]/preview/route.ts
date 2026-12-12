import { NextResponse, type NextRequest } from 'next/server';
import { bookAccess } from '@/domains/books/queries';
import { getViewer } from '@/lib/auth/viewer';
import { readBookFile, stampedCopy } from '@/lib/book-files';

// The free preview: the first `preview_pages` pages of a published book, each
// marked "Preview". Anyone may read it, signed in or not.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const book = await bookAccess(await getViewer(), (await params).id);
  if (!book?.file_path || book.preview_pages < 1 || (book.status !== 'published' && !book.admin)) {
    return NextResponse.json({ error: 'no preview' }, { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const source = await readBookFile(book.file_path);
  if (!source) return NextResponse.json({ error: 'file missing' }, { status: 404, headers: { 'cache-control': 'no-store' } });
  const pdf = await stampedCopy(source, {
    footer: `Free preview · ${book.title} · i12farm.com`,
    mark: 'i12farm preview',
    pages: book.preview_pages,
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': 'inline; filename="preview.pdf"',
      'cache-control': 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
    },
  });
}
