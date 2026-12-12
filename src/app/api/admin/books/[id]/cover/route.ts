import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth/viewer';
import { MAX_COVER_BYTES, deleteBookFile, putBookFile } from '@/lib/book-files';
import { withUser } from '@/lib/db';
import { sameOrigin } from '@/lib/http';
import { sniffImage } from '@/lib/media';

const UUID_RE = /^[0-9a-f-]{36}$/;

// Admin → Books: upload (or replace) a book's cover (shrunk in the browser first).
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
  if (file.size > MAX_COVER_BYTES) return NextResponse.json({ error: 'cover larger than 2 MB' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return NextResponse.json({ error: 'not a JPEG, PNG or WebP image' }, { status: 415 });

  const [old] = await withUser(
    viewer.id,
    (tx) => tx<{ cover_path: string | null }[]>`select cover_path from public.books where id = ${id}`,
  );
  if (!old) return NextResponse.json({ error: 'book not found' }, { status: 404 });
  const path = `books/${id}/${randomUUID()}.${kind.ext}`;
  await putBookFile(path, bytes, kind.type);
  await withUser(viewer.id, (tx) => tx`update public.books set cover_path = ${path} where id = ${id}`);
  if (old.cover_path) await deleteBookFile(old.cover_path);
  revalidatePath('/admin');
  revalidatePath('/ebooks');
  return NextResponse.json({ path }, { status: 201 });
}
