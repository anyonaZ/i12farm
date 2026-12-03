import 'server-only';
import { isDbConfigured, withUser } from '@/lib/db';
import { currentUserId } from '@/lib/auth/session';
import type { FarmSummary } from '@/domains/farms/types';

// Home (Phase A of the Home & Market plan, Dec 2026). Farms come back from
// home_farms() already sorted by their organic score (verified, reviews,
// visitors, complete listings, reliability, + a small bonus for tours). Paid
// farms never move up that order: they only take labelled Sponsored positions
// (1, 4, 7 in a row of 10), at most `home_sponsored_max` per row, and each
// sponsored farm takes a Sponsored position in one row only.

export interface HomeFarm extends FarmSummary {
  score: number;
  has_tours: boolean;
  sponsor_ok: boolean;
  published_at: string | null;
}

export interface HomeCard {
  farm: HomeFarm;
  /** In a paid position: shows the Sponsored label. */
  sponsored: boolean;
}

export interface HomeData {
  spotlight: { farm: HomeFarm; picked: boolean } | null;
  verified: HomeCard[];
  tours: HomeCard[];
  popular: HomeCard[];
  vets: HomeCard[];
  fresh: HomeCard[];
  total: number;
}

const ROW = 10;
const SPONSORED_POSITIONS = [0, 3, 6, 9];
const VET_CATEGORY = 'vet-services';
const NEW_DAYS = 30;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * One row: organic order, with up to `max` Sponsored farms (from `candidates`
 * that are Sponsored and pass the quality floor) placed at fixed positions.
 * `used` collects farms already shown as Sponsored on this page.
 */
export function mixRow(candidates: HomeFarm[], max: number, used: Set<string>, size = ROW): HomeCard[] {
  const pool = shuffle(candidates.filter((f) => f.featured && f.sponsor_ok && !used.has(f.id)));
  const slots = SPONSORED_POSITIONS.filter((p) => p < size).slice(0, Math.max(0, max));
  const paid = pool.slice(0, slots.length);
  const paidIds = new Set(paid.map((f) => f.id));
  const organic = candidates.filter((f) => !paidIds.has(f.id));

  const row: HomeCard[] = [];
  let o = 0;
  let s = 0;
  for (let i = 0; i < size; i++) {
    const wantPaid = s < paid.length && slots[s] === i;
    if (wantPaid) {
      row.push({ farm: paid[s], sponsored: true });
      used.add(paid[s].id);
      s++;
    } else if (o < organic.length) {
      row.push({ farm: organic[o++], sponsored: false });
    } else if (s < paid.length) {
      // Short row: any paid farms left go at the end, still labelled.
      row.push({ farm: paid[s], sponsored: true });
      used.add(paid[s].id);
      s++;
    }
  }
  return row;
}

export async function getHome(county: number | null): Promise<HomeData | null> {
  if (!isDbConfigured) return null;
  const userId = await currentUserId();
  const { farms, pick, max } = await withUser(userId, async (tx) => {
    const farms = await tx<(HomeFarm & { score: string; rating: string | null; min_price_kes: string | null })[]>`
      select id, slug, name, farmer_name, categories, county_code, county_name, place_name, lng, lat, verified, cover_path,
             min_price_kes, min_price_unit, listing_count, rating, review_count, featured, score, has_tours, sponsor_ok,
             published_at::text as published_at
      from public.home_farms(${county}::smallint, 300)`;
    const [pick] = await tx<{ id: string | null }[]>`select public.current_farm_of_week(${county}::smallint) as id`;
    const [setting] = await tx<{ value: unknown }[]>`select value from public.platform_settings where key = 'home_sponsored_max'`;
    return { farms, pick: pick?.id ?? null, max: Number(setting?.value ?? 3) };
  });

  const list: HomeFarm[] = farms.map((f) => ({
    ...f,
    score: Number(f.score),
    rating: f.rating === null ? null : Number(f.rating),
    min_price_kes: f.min_price_kes === null ? null : Number(f.min_price_kes),
  }));
  const used = new Set<string>();

  const picked = pick ? list.find((f) => f.id === pick) : undefined;
  const top = list.find((f) => f.verified);
  const spotlight = picked ? { farm: picked, picked: true } : top ? { farm: top, picked: false } : null;
  const notSpot = (f: HomeFarm) => f.id !== spotlight?.farm.id;

  const verified = mixRow(list.filter((f) => f.verified && notSpot(f)), max, used);
  const tours = mixRow(
    list.filter((f) => f.has_tours),
    Math.min(2, max),
    used,
  );
  const popular = mixRow(list.filter(notSpot), max, used);
  const vets = list
    .filter((f) => f.categories.includes(VET_CATEGORY))
    .slice(0, ROW)
    .map((farm) => ({ farm, sponsored: false }));
  const since = Date.now() - NEW_DAYS * 86_400_000;
  const fresh = list
    .filter((f) => !f.featured && f.published_at && new Date(f.published_at).getTime() >= since)
    .sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
    .slice(0, ROW)
    .map((farm) => ({ farm, sponsored: false }));

  return { spotlight, verified, tours, popular, vets, fresh, total: list.length };
}
