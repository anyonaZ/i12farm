import { NextResponse, type NextRequest } from 'next/server';
import { readMedia, syncLocalToBucket } from '@/lib/media';

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

// Serves farm photos: the local copy, else the bucket (see src/lib/media.ts). File names are random and never reused,
// so they can be cached for a year.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/');
  syncLocalToBucket();
  const bytes = await readMedia(path);
  // A miss must not be cached (by a CDN or the browser): the file may be recovered later.
  if (!bytes) return new NextResponse(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'content-type': TYPES[path.split('.').pop() ?? ''] ?? 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  });
}
