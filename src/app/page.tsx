import { getLocale } from 'next-intl/server';
import { ExploreClient } from '@/components/explore/ExploreClient';
import { COUNTY_FOCUS, listCategoryGroups, listFarmCategories, listPilotCounties } from '@/domains/reference/queries';
import { isDbConfigured } from '@/lib/db';
import type { Locale } from '@/i18n/config';

// Explore: full-screen map of published farms, search, category-group chips and a
// bottom sheet of the farms in view, ordered Sponsored first, then by the organic
// farm score (verified, reviews, visitors, complete listings, tours).
// Links: /?q=milk&county=47&cat=poultry (e.g. the prices page).
export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ q?: string; county?: string; cat?: string }> }) {
  const sp = await searchParams;
  const locale = (await getLocale()) as Locale;
  const [categories, groups, pilots] = await Promise.all([listFarmCategories(locale), listCategoryGroups(locale), listPilotCounties()]);

  if (!isDbConfigured) {
    return (
      <main className="mx-auto w-full px-4 pb-24 pt-10 lg:max-w-3xl">
        <h1 className="text-2xl font-extrabold">i12farm</h1>
        <p className="mt-2 text-soil">Set DATABASE_URL in .env.local and run npm run db:migrate (see README).</p>
      </main>
    );
  }

  return (
    <main>
      <h1 className="sr-only">i12farm</h1>
      <ExploreClient
        categories={(categories ?? []).map((c) => ({ slug: c.slug, name: c.name }))}
        groups={(groups ?? []).map((g) => ({ slug: g.slug, name: g.name }))}
        counties={(pilots ?? []).map((c) => ({ ...c, focus: COUNTY_FOCUS[c.code] ?? null }))}
        initialQ={(sp.q ?? '').slice(0, 80)}
        initialCounty={pilots?.find((c) => String(c.code) === sp.county)?.code ?? null}
        initialCat={groups?.find((g) => g.slug === sp.cat)?.slug ?? null}
      />
    </main>
  );
}
