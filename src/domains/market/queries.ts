import 'server-only';
import { withUser } from '@/lib/db';

export type ListingType = 'produce' | 'livestock' | 'input' | 'service' | 'experience';
export const LISTING_TYPES: ListingType[] = ['produce', 'livestock', 'input', 'service', 'experience'];
export type MarketSort = 'recommended' | 'lowest' | 'nearest' | 'newest';

export interface MarketItem {
  id: string;
  farm_id: string;
  farm_slug: string;
  farm_name: string;
  farm_categories: string[];
  county_code: number;
  county_name: string;
  place_name: string | null;
  verified: boolean;
  cover_path: string | null;
  rating: number | null;
  review_count: number;
  type: ListingType;
  product_slug: string | null;
  product_name_en: string | null;
  product_name_sw: string | null;
  category_slug: string | null;
  title: string;
  unit: string;
  price_kes: number | null;
  quantity: number | null;
  created_at: string;
  farm_score: number;
  sponsored: boolean;
  was_price: number | null;
  trend: number | null;
  county_median: number | null;
  distance_km: number | null;
  mine: boolean;
  /** The running ad behind a Sponsored slot (for counting views and taps). */
  ad_id: string | null;
}

export interface MarketFilters {
  county: number | null;
  group: string | null;
  type: ListingType | null;
  verified: boolean;
  q: string;
  near: { lng: number; lat: number } | null;
}

export function marketListings(viewerId: string | null, f: MarketFilters): Promise<MarketItem[]> {
  return withUser(
    viewerId,
    (tx) => tx<MarketItem[]>`
      select m.*, m.created_at::text as created_at
      from public.market_listings(
        ${f.county}::smallint,
        public.category_filter(${f.group}::text),
        ${f.type}::public.listing_type,
        ${f.verified},
        ${f.q || null}::text,
        ${f.near?.lng ?? null}::double precision,
        ${f.near?.lat ?? null}::double precision,
        500
      ) m`,
  );
}

const DAY = 86_400_000;

/** Round-robin across farms (in organic order) so one farm with many listings doesn't fill the page. */
function spreadFarms(items: MarketItem[]): MarketItem[] {
  const byFarm = new Map<string, MarketItem[]>();
  for (const i of items) byFarm.set(i.farm_id, [...(byFarm.get(i.farm_id) ?? []), i]);
  const queues = [...byFarm.values()];
  const out: MarketItem[] = [];
  for (let round = 0; out.length < items.length; round++) {
    for (const q of queues) if (q[round]) out.push(q[round]);
  }
  return out;
}

/**
 * The product grid. "Recommended" is the organic order (farm score, newest first,
 * farms spread out) with Sponsored listings only in labelled slots: positions 1
 * and 6 of every 10 (2 in 10, under the 3-in-10 cap), one per farm per page.
 * Payment never moves an unsponsored listing.
 */
export function arrangeGrid(items: MarketItem[], sort: MarketSort): { item: MarketItem; slot: boolean }[] {
  const byPrice = (a: MarketItem, b: MarketItem) => (a.price_kes ?? Infinity) - (b.price_kes ?? Infinity);
  if (sort === 'lowest') return [...items].sort(byPrice).map((item) => ({ item, slot: false }));
  if (sort === 'newest')
    return [...items].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((item) => ({ item, slot: false }));
  if (sort === 'nearest')
    return [...items]
      .sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity) || b.farm_score - a.farm_score)
      .map((item) => ({ item, slot: false }));

  const organic = spreadFarms(items);
  const seen = new Set<string>();
  const ads = organic.filter((i) => i.sponsored && !seen.has(i.farm_id) && seen.add(i.farm_id));
  const adIds = new Set(ads.map((a) => a.id));
  const rest = organic.filter((i) => !adIds.has(i.id));
  const out: { item: MarketItem; slot: boolean }[] = [];
  while (rest.length || ads.length) {
    const pos = out.length % 10;
    if ((pos === 1 || pos === 6) && ads.length) out.push({ item: ads.shift()!, slot: true });
    else if (rest.length) out.push({ item: rest.shift()!, slot: false });
    else break; // leftover ads never fill the page on their own
  }
  return out;
}

export interface MarketRails {
  sponsored: MarketItem[];
  deals: MarketItem[];
  trending: MarketItem[];
  visits: MarketItem[];
  fresh: MarketItem[];
}

export function marketRails(items: MarketItem[]): MarketRails {
  const now = Date.now();
  const onePerFarm = (list: MarketItem[], max: number) => {
    const seen = new Set<string>();
    return list.filter((i) => !seen.has(i.farm_id) && seen.add(i.farm_id)).slice(0, max);
  };
  const drop = (i: MarketItem) => (i.was_price && i.price_kes ? 1 - i.price_kes / i.was_price : 0);
  return {
    sponsored: onePerFarm(items.filter((i) => i.sponsored), 6),
    deals: onePerFarm([...items.filter((i) => i.was_price)].sort((a, b) => drop(b) - drop(a)), 12),
    trending: onePerFarm([...items.filter((i) => i.trend)].sort((a, b) => (b.trend ?? 0) - (a.trend ?? 0)), 12),
    visits: onePerFarm(items.filter((i) => i.type === 'experience'), 12),
    fresh: onePerFarm(
      [...items.filter((i) => now - Date.parse(i.created_at) < 14 * DAY)].sort((a, b) => b.created_at.localeCompare(a.created_at)),
      12,
    ),
  };
}
