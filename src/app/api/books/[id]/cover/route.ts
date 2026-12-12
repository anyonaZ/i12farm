import { NextResponse, type NextRequest } from 'next/server';
import { bookAccess } from '@/domains/books/queries';
import { getViewer } from '@/lib/auth/viewer';
import { readBookFile } from '@/lib/book-files';

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

// A book's cover. Published books' covers are public; drafts only for admins.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const book = await bookAccess(await getViewer(), (await params).id);
  if (!book?.cover_path || (book.status !== 'published' && !book.admin && !book.owned)) {
    return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const bytes = await readBookFile(book.cover_path);
  if (!bytes) return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'content-type': TYPES[book.cover_path.split('.').pop() ?? ''] ?? 'application/octet-stream',
      // The URL carries ?v=<updated_at>, so a new cover gets a new URL.
      'cache-control': book.status === 'published' ? 'public, max-age=31536000, immutable' : 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
