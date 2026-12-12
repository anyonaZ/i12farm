// The visitor's network address, for limits (sign-ups per network, taps,
// sign-in throttling, session records).
//
// Behind a proxy (Hostinger's web server, a load balancer, Cloudflare) the
// address arrives in X-Forwarded-For. A visitor can send their own
// X-Forwarded-For too, and proxies ADD to it rather than replace it, so the
// FIRST entry is whatever the visitor typed. The entries a visitor cannot
// fake are the last ones, written by our own proxies. TRUSTED_PROXY_HOPS says
// how many proxies sit in front of the app (default 1: Hostinger's web
// server); the address we use is that many entries from the right.
//
// Set TRUSTED_PROXY_HOPS=2 if Cloudflare (or another proxy) is added in front
// of Hostinger, and 0 when the app is reached directly (then no header is
// trusted). Check: Admin → Settings shows what the app sees for your visit.

const IP_RE = /^[0-9a-f.:]{3,45}$/i;

export function trustedProxyHops(): number {
  const n = Number(process.env.TRUSTED_PROXY_HOPS ?? 1);
  return Number.isInteger(n) && n >= 0 && n <= 5 ? n : 1;
}

/** The address our nearest trusted proxy saw, or null when unknown. */
export function clientAddress(headers: Headers): string | null {
  const hops = trustedProxyHops();
  if (hops === 0) return null;
  const chain = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // Fewer entries than proxies: the chain is not what we expect, so don't
  // guess from it. X-Real-IP is only set by a proxy (never passed through
  // from visitors by Hostinger/nginx), so it is the fallback.
  const candidate = chain.length >= hops ? chain[chain.length - hops] : headers.get('x-real-ip')?.trim();
  const ip = candidate?.replace(/^\[|\]$/g, '').replace(/^::ffff:/i, '');
  return ip && IP_RE.test(ip) ? ip : null;
}
