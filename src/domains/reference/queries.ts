import 'server-only';
import { cache } from 'react';
import { isDbConfigured, withUser } from '@/lib/db';
import type { Locale } from '@/i18n/config';

// Reference data is public and small; read as an anonymous visitor, once per request.

export interface FarmCategory {
  slug: string;
  name: string;
  icon: string;
  /** The group this activity sits in (Explore filters by group). */
  group: string;
}

export interface FarmCategoryGroup {
  slug: string;
  name: string;
  categories: FarmCategory[];
}

export interface County {
  code: number;
  name: string;
}

const categoriesRaw = cache(async () =>
  withUser(
    null,
    (tx) => tx<{ slug: string; name_en: string; name_sw: string; icon: string; group_slug: string }[]>`
    select c.slug, c.name_en, c.name_sw, c.icon, c.group_slug
    from public.farm_categories c join public.farm_category_groups g on g.slug = c.group_slug
    where c.active and g.active order by g.sort_order, c.sort_order`,
  ),
);

const groupsRaw = cache(async () =>
  withUser(
    null,
    (tx) => tx<{ slug: string; name_en: string; name_sw: string }[]>`
    select slug, name_en, name_sw from public.farm_category_groups where active order by sort_order`,
  ),
);

/** Every farm activity a farm can pick, in group order. */
export async function listFarmCategories(locale: Locale): Promise<FarmCategory[] | null> {
  if (!isDbConfigured) return null;
  const rows = await categoriesRaw().catch(() => null);
  return rows?.map((c) => ({ slug: c.slug, icon: c.icon, group: c.group_slug, name: locale === 'sw' ? c.name_sw : c.name_en })) ?? null;
}

/** The groups, each with its activities: the category pickers and the Explore filter. */
export async function listCategoryGroups(locale: Locale): Promise<FarmCategoryGroup[] | null> {
  if (!isDbConfigured) return null;
  const [groups, categories] = await Promise.all([groupsRaw().catch(() => null), listFarmCategories(locale)]);
  if (!groups || !categories) return null;
  return groups
    .map((g) => ({
      slug: g.slug,
      name: locale === 'sw' ? g.name_sw : g.name_en,
      categories: categories.filter((c) => c.group === g.slug),
    }))
    .filter((g) => g.categories.length > 0);
}

export async function listCounties(): Promise<County[] | null> {
  if (!isDbConfigured) return null;
  return withUser(null, (tx) => tx<County[]>`select code, name from public.counties order by name`).catch(() => null);
}

export const listPilotCounties = cache(async (): Promise<County[] | null> => {
  if (!isDbConfigured) return null;
  return withUser(null, (tx) => tx<County[]>`select code, name from public.counties where is_pilot order by name`).catch(() => null);
});

export interface Product {
  slug: string;
  /** null: any farm can offer it (training, farm tours). */
  category: string | null;
  name: string;
  unit: string;
}

export async function listProducts(locale: Locale): Promise<Product[]> {
  if (!isDbConfigured) return [];
  const rows = await withUser(
    null,
    (tx) => tx<{ slug: string; category_slug: string | null; name_en: string; name_sw: string; default_unit: string }[]>`
    select slug, category_slug, name_en, name_sw, default_unit from public.products where active order by name_en`,
  );
  return rows.map((p) => ({
    slug: p.slug,
    category: p.category_slug,
    unit: p.default_unit,
    name: locale === 'sw' ? p.name_sw : p.name_en,
  }));
}

export interface SubCounty {
  id: number;
  county_code: number;
  name: string;
}

export async function listPilotSubCounties(): Promise<SubCounty[]> {
  if (!isDbConfigured) return [];
  return withUser(
    null,
    (tx) => tx<SubCounty[]>`
    select s.id, s.county_code, s.name from public.sub_counties s
    join public.counties c on c.code = s.county_code and c.is_pilot
    order by s.name`,
  );
}

export interface PilotCounty extends County {
  focus: [number, number] | null;
}

// County focus points for centring the map; these match the reference_data migration.
export const COUNTY_FOCUS: Record<number, [number, number]> = {
  22: [36.835, -1.171],
  42: [34.768, -0.092],
  43: [34.457, -0.527],
  44: [34.473, -1.063],
  47: [36.817, -1.286],
};
