import 'server-only';
import { readdirSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { AwsClient } from 'aws4fetch';

// Where farm photos are kept. Two drivers, chosen by MEDIA_DRIVER:
//   local  files under MEDIA_DIR (default ./data/media), served by /media/…
//          Right for a laptop or a VPS with a disk.
//   s3     any S3-compatible bucket: Cloudflare R2 (10 GB free, no egress
//          fees), Backblaze B2, MinIO. Set S3_ENDPOINT, S3_BUCKET,
//          S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY. The bucket is the
//          master copy and the local folder keeps a copy of each photo as a
//          cache and backup. Photos are still served by /media/… (read from
//          the local copy, else fetched from the bucket), so the bucket can
//          stay private. Optionally set NEXT_PUBLIC_MEDIA_URL to a public
//          bucket URL to have browsers load photos from the bucket directly.
//          Photos already on the local disk are copied up to the bucket
//          automatically (syncLocalToBucket).

export const MEDIA_PATH_RE = /^farms\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg|png)$/;
export const MAX_PHOTO_BYTES = 2_000_000;
export const MAX_PHOTOS_PER_FARM = 8;

const driver = (process.env.MEDIA_DRIVER ?? (process.env.S3_BUCKET ? 's3' : 'local')) as 'local' | 's3';

// Hostinger's Node.js web apps run each build from a fresh folder,
// /home/<user>/domains/<domain>/hbuilds/versions/<build>/nodejs, and keep only
// the last three builds. A ./data/media inside that folder is therefore left
// behind (and later deleted) on every deploy, so photos vanish. On Hostinger we
// keep them beside hbuilds instead (/home/<user>/domains/<domain>/media),
// which deployments never touch.
const cwd = process.cwd();
const hostingerSite = cwd.includes('/hbuilds/') ? cwd.slice(0, cwd.indexOf('/hbuilds/')) : null;

const localRoot = resolve(
  /*turbopackIgnore: true*/ process.env.MEDIA_DIR ??
    (hostingerSite ? join(/*turbopackIgnore: true*/ hostingerSite, 'media') : join(/*turbopackIgnore: true*/ cwd, 'data', 'media')),
);

// Photos uploaded before this fix sit in ./data/media of earlier builds that
// Hostinger still keeps. When a photo is missing, look there once and copy it over.
function legacyRoots(): string[] {
  if (!hostingerSite || process.env.MEDIA_DIR) return [];
  const versions = join(/*turbopackIgnore: true*/ hostingerSite, 'hbuilds', 'versions');
  try {
    return readdirSync(/*turbopackIgnore: true*/ versions).map((b) =>
      join(/*turbopackIgnore: true*/ versions, b, 'nodejs', 'data', 'media'),
    );
  } catch {
    return [];
  }
}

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
  if (!MEDIA_PATH_RE.test(path)) throw new Error('bad media path');
  return join(/*turbopackIgnore: true*/ localRoot, path);
}

async function writeLocal(path: string, bytes: Uint8Array): Promise<void> {
  const file = localPath(path);
  await mkdir(/*turbopackIgnore: true*/ dirname(file), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ file, bytes);
}

async function bucketPut(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
  const response = await s3Client().fetch(s3Url(path), {
    method: 'PUT',
    body: new Uint8Array(bytes).buffer as ArrayBuffer,
    headers: { 'content-type': contentType, 'cache-control': 'public, max-age=31536000, immutable' },
  });
  if (!response.ok) throw new Error(`storage upload failed (${response.status})`);
}

export async function putMedia(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
  if (driver === 's3') {
    try {
      await bucketPut(path, bytes, contentType);
    } catch (error) {
      // Bucket down or keys wrong: keep the photo on disk so the farmer's upload
      // still works, and copy it up on the next sync.
      console.error('[media] bucket upload failed, kept on disk', error);
      await writeLocal(path, bytes);
      syncPending = true;
      return;
    }
    // Local copy: faster to serve, and a backup. Losing it is harmless.
    await writeLocal(path, bytes).catch(() => undefined);
    return;
  }
  await writeLocal(path, bytes);
}

export async function deleteMedia(path: string): Promise<void> {
  if (driver === 's3') await s3Client().fetch(s3Url(path), { method: 'DELETE' });
  await unlink(/*turbopackIgnore: true*/ localPath(path)).catch(() => undefined);
}

async function readFromDisk(path: string): Promise<Buffer | null> {
  const file = localPath(path);
  const bytes = await readFile(/*turbopackIgnore: true*/ file).catch(() => null);
  if (bytes) return bytes;
  for (const root of legacyRoots()) {
    const old = join(/*turbopackIgnore: true*/ root, path);
    const found = await readFile(/*turbopackIgnore: true*/ old).catch(() => null);
    if (!found) continue;
    await mkdir(/*turbopackIgnore: true*/ dirname(file), { recursive: true })
      .then(() => copyFile(/*turbopackIgnore: true*/ old, file))
      .catch(() => undefined);
    return found;
  }
  return null;
}

/** A stored photo's bytes: the local copy first, then (s3 driver) the bucket. */
export async function readMedia(path: string): Promise<Buffer | null> {
  if (!MEDIA_PATH_RE.test(path)) return null;
  const local = await readFromDisk(path);
  if (local || driver !== 's3') return local;
  const response = await s3Client()
    .fetch(s3Url(path))
    .catch(() => null);
  if (!response?.ok) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeLocal(path, bytes).catch(() => undefined);
  return bytes;
}

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

async function listPhotos(root: string): Promise<string[]> {
  const farms = await readdir(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ root, 'farms')).catch(() => [] as string[]);
  const paths: string[] = [];
  for (const farm of farms) {
    const files = await readdir(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ root, 'farms', farm)).catch(() => [] as string[]);
    for (const f of files) {
      const path = `farms/${farm}/${f}`;
      if (MEDIA_PATH_RE.test(path)) paths.push(path);
    }
  }
  return paths;
}

let lastSync = 0;
let syncPending = true;
const SYNC_RETRY_MS = 10 * 60 * 1000;
/**
 * Copies photos that exist only on this server's disk (including ones left in
 * earlier Hostinger builds) up to the bucket. Runs once per server start, in
 * the background, and again (at most every 10 minutes) while a photo is
 * waiting to go up. It is safe to repeat and skips what the bucket has.
 */
export function syncLocalToBucket(): void {
  if (driver !== 's3' || !syncPending || Date.now() - lastSync < SYNC_RETRY_MS) return;
  lastSync = Date.now();
  syncPending = false;
  void (async () => {
    let copied = 0;
    let failed = 0;
    const seen = new Set<string>();
    for (const root of [localRoot, ...legacyRoots()]) {
      for (const path of await listPhotos(root)) {
        if (seen.has(path)) continue;
        seen.add(path);
        try {
          const head = await s3Client().fetch(s3Url(path), { method: 'HEAD' });
          if (head.ok) continue;
          const bytes = await readFile(/*turbopackIgnore: true*/ join(/*turbopackIgnore: true*/ root, path));
          await bucketPut(path, bytes, TYPES[path.split('.').pop() ?? ''] ?? 'application/octet-stream');
          copied++;
        } catch {
          failed++;
          syncPending = true;
        }
      }
    }
    if (copied || failed) console.info(`[media] copied ${copied} photo(s) to the bucket, ${failed} failed`);
  })();
}

/** Identify the image type from its first bytes; the browser's declared type is not trusted. */
export function sniffImage(bytes: Uint8Array): { ext: 'webp' | 'jpg' | 'png'; type: string } | null {
  if (
    bytes.length > 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', type: 'image/webp' };
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', type: 'image/png' };
  }
  return null;
}
