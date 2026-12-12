import 'server-only';
import { withUser } from '@/lib/db';
import type { Viewer } from '@/lib/auth/viewer';

export type AdPlacement = 'sponsored_farm' | 'sponsored_product' | 'vet_spotlight' | 'prices_banner';
export const AD_PLACEMENTS: AdPlacement[] = ['sponsored_farm', 'sponsored_product', 'vet_spotlight', 'prices_banner'];
export type AdStatus = 'awaiting_review' | 'refused' | 'awaiting_payment' | 'active' | 'expired' | 'cancelled';

export interface PromotionState {
  id: string;
  status: AdStatus;
  days: number;
  amount_kes: number;
  starts_at: string | null;
  ends_at: string | null;
  payment: 'requested' | 'succeeded' | 'failed' | 'cancelled' | 'expired' | null;
  payment_desc: string | null;
}

export async function getPromotion(viewer: Viewer, id: string): Promise<PromotionState | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await withUser(
    viewer.id,
    (tx) => tx<PromotionState[]>`
    select p.id, p.status, p.days, p.amount_kes, p.starts_at::text as starts_at, p.ends_at::text as ends_at,
           (select x.status::text from public.payments x where x.promotion_id = p.id order by x.requested_at desc limit 1) as payment,
           (select x.result_desc from public.payments x where x.promotion_id = p.id order by x.requested_at desc limit 1) as payment_desc
    from public.farm_promotions p where p.id = ${id}`,
  );
  return row ?? null;
}

/** For My Farm: when each managed farm's Sponsored farm period ends (null = not sponsored). */
export async function featuredUntil(viewer: Viewer, farmIds: string[]): Promise<Record<string, string | null>> {
  if (farmIds.length === 0) return {};
  const rows = await withUser(
    viewer.id,
    (tx) => tx<{ farm_id: string; until: string | null }[]>`
    select f.id as farm_id,
           (select max(p.ends_at)::text from public.farm_promotions p
             where p.farm_id = f.id and p.placement = 'sponsored_farm' and p.status = 'active' and p.ends_at > now()) as until
    from unnest(${farmIds}::uuid[]) as f(id)`,
  );
  return Object.fromEntries(rows.map((r) => [r.farm_id, r.until]));
}

export interface AdSettings {
  placements: Record<AdPlacement, { slots: number; week: [number, number] }>;
  busyCounties: number[];
  verifiedDiscountPct: number;
  requireReview: boolean;
}

const DEFAULT_PLACEMENTS: AdSettings['placements'] = {
  sponsored_farm: { slots: 6, week: [300, 200] },
  sponsored_product: { slots: 12, week: [150, 100] },
  vet_spotlight: { slots: 2, week: [300, 200] },
  prices_banner: { slots: 1, week: [1500, 1000] },
};

export async function getAdSettings(): Promise<AdSettings> {
  const rows = await withUser(
    null,
    (tx) => tx<{ key: string; value: unknown }[]>`
    select key, value from public.platform_settings
    where key in ('ad_placements', 'ad_busy_counties', 'ad_verified_discount_pct', 'ads_require_review')`,
  );
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    placements: { ...DEFAULT_PLACEMENTS, ...((v.ad_placements as AdSettings['placements'] | undefined) ?? {}) },
    busyCounties: (v.ad_busy_counties as number[] | undefined) ?? [47, 22],
    verifiedDiscountPct: Number(v.ad_verified_discount_pct ?? 25),
    requireReview: v.ads_require_review !== false,
  };
}

/** The same sum as ad_quote() in the database, for showing the price before asking. */
export function adPrice(s: AdSettings, placement: AdPlacement, county: number, weeks: number, verified: boolean) {
  const week = s.placements[placement].week[s.busyCounties.includes(county) ? 0 : 1];
  const pct = verified ? s.verifiedDiscountPct : 0;
  return { week, pct, total: Math.max(1, Math.round((week * weeks * (100 - pct)) / 100)) };
}

export interface FarmAd {
  id: string;
  placement: AdPlacement;
  status: AdStatus;
  days: number;
  amount_kes: number;
  county_name: string | null;
  listing_title: string | null;
  headline: string | null;
  review_note: string | null;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

/** Every ad of one farm, newest first (RLS: the farm's managers and admins). */
export async function listFarmAds(viewer: Viewer, farmId: string): Promise<FarmAd[]> {
  return withUser(
    viewer.id,
    (tx) => tx<FarmAd[]>`
    select p.id, p.placement, p.status, p.days, p.amount_kes, c.name as county_name, l.title as listing_title,
           p.headline, p.review_note, p.starts_at::text as starts_at, p.ends_at::text as ends_at, p.created_at::text as created_at
    from public.farm_promotions p
    left join public.counties c on c.code = p.county_code
    left join public.listings l on l.id = p.listing_id
    where p.farm_id = ${farmId}
    order by p.created_at desc
    limit 50`,
  );
}

export interface AdminAd extends FarmAd {
  farm_id: string;
  farm_name: string;
  farm_slug: string;
  verified: boolean;
}

/** Admin → Ads: waiting for review, then waiting for payment, running and scheduled. */
export async function adminListAds(viewer: Viewer): Promise<AdminAd[]> {
  return withUser(
    viewer.id,
    (tx) => tx<AdminAd[]>`
    select p.id, p.placement, p.status, p.days, p.amount_kes, c.name as county_name, l.title as listing_title,
           p.headline, p.review_note, p.starts_at::text as starts_at, p.ends_at::text as ends_at, p.created_at::text as created_at,
           f.id as farm_id, f.name as farm_name, f.slug as farm_slug, f.verified_at is not null as verified
    from public.farm_promotions p
    join public.farms f on f.id = p.farm_id
    left join public.counties c on c.code = p.county_code
    left join public.listings l on l.id = p.listing_id
    where p.status in ('awaiting_review', 'awaiting_payment', 'active')
       or p.created_at > now() - interval '30 days'
    order by case p.status when 'awaiting_review' then 0 when 'active' then 1 when 'awaiting_payment' then 2 else 3 end,
             p.created_at
    limit 200`,
  );
}

export interface SpotlightVet {
  ad_id: string;
  farm_id: string;
  slug: string;
  name: string;
  place_name: string | null;
  county_name: string;
  headline: string | null;
  cover_path: string | null;
  verified: boolean;
}

/** Paid vet spotlight for a county (empty without a county). */
export async function vetSpotlight(county: number | null): Promise<SpotlightVet[]> {
  if (!county) return [];
  return withUser(null, (tx) => tx<SpotlightVet[]>`select * from public.vet_spotlight(${county}::smallint)`).catch(() => []);
}

export interface PricesBannerAd {
  ad_id: string;
  farm_id: string;
  slug: string;
  name: string;
  headline: string;
  cover_path: string | null;
  verified: boolean;
}

/** The paid banner for the Prices page of a county, if one is running. */
export async function pricesBanner(county: number | null): Promise<PricesBannerAd | null> {
  if (!county) return null;
  const [row] = await withUser(null, (tx) => tx<PricesBannerAd[]>`select * from public.prices_banner(${county}::smallint)`).catch(
    () => [] as PricesBannerAd[],
  );
  return row ?? null;
}

export interface AdStats {
  ad_id: string;
  seen: number;
  taps: number;
  farm_views: number;
  contacts: number;
  orders: number;
}

/** What each ad that has run brought in, during its paid days. */
export async function adStats(viewer: Viewer, farmId: string): Promise<Record<string, AdStats>> {
  const rows = await withUser(viewer.id, (tx) => tx<AdStats[]>`select * from public.ad_stats(${farmId})`);
  return Object.fromEntries(rows.map((r) => [r.ad_id, r]));
}
