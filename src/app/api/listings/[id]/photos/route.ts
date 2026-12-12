import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth/viewer';
import { withUser } from '@/lib/db';
import { sameOrigin } from '@/lib/http';
import { allow } from '@/lib/rate-limit';
import { MAX_PHOTO_BYTES, MAX_PHOTOS_PER_LISTING, putMedia, sniffImage } from '@/lib/media';

const UUID_RE = /^[0-9a-f-]{36}$/;

// Upload one product photo (already shrunk on the phone). Stored beside the
// farm's photos (farms/<farm id>/…) but listed in listing_media, so the farm
// gallery is untouched. Only the farm's managers may add one (RLS).
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: 'signed out' }, { status: 401 });
  if (!allow(`photo:${viewer.id}`, 40, 600_000))
    return NextResponse.json({ error: 'too many uploads, wait a few minutes' }, { status: 429 });
  const { id: listingId } = await params;
  if (!UUID_RE.test(listingId)) return NextResponse.json({ error: 'bad product' }, { status: 400 });

  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof Blob)) return NextResponse.json({ error: 'no file' }, { status: 400 });
  if (file.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: 'photo larger than 2 MB' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return NextResponse.json({ error: 'not a JPEG, PNG or WebP image' }, { status: 415 });
  const width = Math.min(Math.max(Number(form?.get('width')) || 0, 0), 10000) || null;
  const height = Math.min(Math.max(Number(form?.get('height')) || 0, 0), 10000) || null;

  const [listing] = await withUser(
    viewer.id,
    (tx) => tx<{ farm_id: string; ok: boolean; n: number }[]>`
      select l.farm_id, public.can_manage_farm(l.farm_id) as ok,
             (select count(*)::int from public.listing_media m where m.listing_id = l.id) as n
      from public.listings l where l.id = ${listingId} and l.status <> 'archived'`,
  );
  if (!listing) return NextResponse.json({ error: 'product not found' }, { status: 404 });
  if (!listing.ok) return NextResponse.json({ error: 'not your farm' }, { status: 403 });
  if (listing.n >= MAX_PHOTOS_PER_LISTING)
    return NextResponse.json({ error: `at most ${MAX_PHOTOS_PER_LISTING} photos per product` }, { status: 409 });

  const path = `farms/${listing.farm_id}/${randomUUID()}.${kind.ext}`;
  await putMedia(path, bytes, kind.type);
  const [media] = await withUser(
    viewer.id,
    (tx) => tx<{ id: string }[]>`
    insert into public.listing_media (listing_id, farm_id, storage_path, position, width, height, bytes)
    values (${listingId}, ${listing.farm_id}, ${path},
            coalesce((select max(position) + 1 from public.listing_media where listing_id = ${listingId}), 0),
            ${width}, ${height}, ${bytes.length})
    returning id`,
  );
  revalidatePath('/market');
  revalidatePath('/my-farm');
  return NextResponse.json({ id: media.id, path }, { status: 201 });
}
