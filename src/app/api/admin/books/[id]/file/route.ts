import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth/viewer';
import { MAX_BOOK_BYTES, countPages, deleteBookFile, isPdf, putBookFile } from '@/lib/book-files';
import { withUser } from '@/lib/db';
import { sameOrigin } from '@/lib/http';

const UUID_RE = /^[0-9a-f-]{36}$/;

// Admin → Books: upload (or replace) a book's PDF. The file is checked to be a
// PDF that opens, its pages are counted, and the old file is removed.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: 'signed out' }, { status: 401 });
  if (!viewer.roles.includes('admin')) return NextResponse.json({ error: 'admins only' }, { status: 403 });
  const { id } = await params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: 'bad book' }, { status: 400 });

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof Blob)) return NextResponse.json({ error: 'no file' }, { status: 400 });
  if (file.size > MAX_BOOK_BYTES) return NextResponse.json({ error: 'PDF larger than 50 MB' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(bytes)) return NextResponse.json({ error: 'not a PDF file' }, { status: 415 });
  const pages = await countPages(bytes);
  if (!pages) return NextResponse.json({ error: 'this PDF could not be opened (damaged or password-protected)' }, { status: 422 });

  const [old] = await withUser(viewer.id, (tx) => tx<{ file_path: string | null }[]>`select file_path from public.books where id = ${id}`);
  if (!old) return NextResponse.json({ error: 'book not found' }, { status: 404 });
  const path = `books/${id}/${randomUUID()}.pdf`;
  await putBookFile(path, bytes, 'application/pdf');
  const [row] = await withUser(
    viewer.id,
    (tx) => tx<{ id: string }[]>`
    update public.books set file_path = ${path}, file_bytes = ${bytes.length}, pages = ${Math.min(pages, 2000)},
           preview_pages = least(preview_pages, ${pages})
    where id = ${id} returning id`,
  );
  if (!row) {
    await deleteBookFile(path);
    return NextResponse.json({ error: 'book not found' }, { status: 404 });
  }
  if (old.file_path) await deleteBookFile(old.file_path);
  revalidatePath('/admin');
  revalidatePath('/ebooks');
  return NextResponse.json({ pages, bytes: bytes.length }, { status: 201 });
}
