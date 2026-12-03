import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Icon, CATEGORY_ICON } from '@/components/Icon';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { Logo, PinSprout } from '@/components/Logo';
import { ScrollRow } from '@/components/ScrollRow';
import { CountyPicker, HomeViewTracker } from '@/components/home/CountyPicker';
import { HomeFarmCard, SpotlightCard, type HomeCardFarm } from '@/components/home/HomeFarmCard';
import { getHome, type HomeCard, type HomeFarm } from '@/domains/home/queries';
import { priceIndex } from '@/domains/insights/queries';
import { listCategoryGroups, listFarmCategories, listPilotCounties, listProducts } from '@/domains/reference/queries';
import { COUNTY_COOKIE } from '@/lib/county-cookie';
import { isDbConfigured } from '@/lib/db';
import { kes } from '@/lib/format';
import type { Locale } from '@/i18n/config';

// Home (Dec 2026): farms for the visitor's county in rows, verified farms
// first, farms offering visits in their own row, and a few labelled Sponsored
// positions. The map that used to live here is at /map.
type Search = { searchParams: Promise<{ county?: string; q?: string; cat?: string }> };

export default async function HomePage({ searchParams }: Search) {
  const sp = await searchParams;
  // Old Explore links (/?q=milk&county=47) still work: they open the map.
  if (sp.q || sp.cat) {
    const q = new URLSearchParams();
    for (const k of ['q', 'county', 'cat'] as const) if (sp[k]) q.set(k, sp[k]!);
    redirect(`/map?${q}`);
  }

  const t = await getTranslations();
  const locale = (await getLocale()) as Locale;

  if (!isDbConfigured) {
    return (
      <main className="mx-auto w-full px-4 pb-24 pt-10 lg:max-w-3xl">
        <h1 className="text-2xl font-extrabold">i12farm</h1>
        <p className="mt-2 text-soil">Set DATABASE_URL in .env.local and run npm run db:migrate (see README).</p>
      </main>
    );
  }

  const [pilots, groups, categories, products] = await Promise.all([
    listPilotCounties(),
    listCategoryGroups(locale),
    listFarmCategories(locale),
    listProducts(locale),
  ]);
  const remembered = (await cookies()).get(COUNTY_COOKIE)?.value;
  const wanted = sp.county ?? remembered;
  const county = wanted && wanted !== 'all' ? (pilots?.find((c) => String(c.code) === wanted) ?? null) : null;
  const [home, prices] = await Promise.all([getHome(county?.code ?? null), priceIndex(county?.code ?? null, 2)]);

  const categoryName = (slug: string) => categories?.find((c) => c.slug === slug)?.name ?? slug;
  const card = (f: HomeFarm): HomeCardFarm => ({
    id: f.id,
    slug: f.slug,
    name: f.name,
    place: [f.place_name, f.county_name].filter(Boolean).join(' · '),
    label: f.categories.slice(0, 2).map(categoryName).join(' · '),
    category: f.categories[0],
    cover_path: f.cover_path,
    verified: f.verified,
    has_tours: f.has_tours,
    min_price_kes: f.min_price_kes,
    min_price_unit: f.min_price_unit,
    rating: f.rating,
    review_count: f.review_count,
  });
  const countyQ = county ? `county=${county.code}` : '';
  const mapHref = (extra = '') => {
    const q = [countyQ, extra].filter(Boolean).join('&');
    return q ? `/map?${q}` : '/map';
  };
  const where = county?.name ?? t('home.pilotCounties');

  // This week's three busiest products on the prices page.
  const thisWeek = prices.reduce((w, s) => (s.points.at(-1)!.week > w ? s.points.at(-1)!.week : w), '');
  const topPrices = prices
    .filter((s) => s.points.at(-1)!.week === thisWeek)
    .sort((a, b) => b.points.at(-1)!.farms - a.points.at(-1)!.farms)
    .slice(0, 3);
  const unitName = (u: string) => (t.has(`units.${u}`) ? t(`units.${u}` as never) : u);

  const rows: { key: string; title: string; note?: string; cards: HomeCard[]; more?: string }[] = home
    ? [
        { key: 'verified', title: t('home.verifiedTitle', { where }), note: t('home.verifiedNote'), cards: home.verified, more: mapHref() },
        { key: 'tours', title: t('home.toursTitle'), note: t('home.toursNote'), cards: home.tours },
        { key: 'popular', title: t('home.popularTitle', { where }), cards: home.popular, more: mapHref() },
        { key: 'vets', title: t('home.vetsTitle'), cards: home.vets, more: '/vets' },
        { key: 'new', title: t('home.newTitle'), note: t('home.newNote'), cards: home.fresh },
      ]
    : [];

  return (
    <main className="mx-auto flex w-full flex-col gap-7 pb-28 pt-4 lg:max-w-6xl lg:gap-9 lg:px-8 lg:pb-16 lg:pt-8">
      <HomeViewTracker county={county?.code ?? null} />
      <header className="flex items-center justify-between gap-3 px-4 lg:hidden">
        <Logo height={32} />
        <LanguageSwitch />
      </header>

      <section className="flex flex-col gap-3 px-4 lg:px-0" aria-labelledby="home-title">
        <h1 id="home-title" className="text-[26px] font-extrabold leading-tight tracking-tight lg:text-4xl">
          {t('home.title')}
        </h1>
        <form action="/map" method="get" className="flex gap-2" role="search">
          {county ? <input type="hidden" name="county" value={county.code} /> : null}
          <label htmlFor="home-q" className="sr-only">
            {t('home.searchLabel')}
          </label>
          <span className="relative flex-1">
            <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-soil" />
            <input id="home-q" name="q" type="search" maxLength={80} placeholder={t('home.searchPlaceholder')} className="input pl-10" />
          </span>
          <button type="submit" className="btn-primary w-auto px-5">
            {t('home.searchButton')}
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <CountyPicker counties={pilots ?? []} value={county?.code ?? null} />
          <Link href={mapHref()} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-sprout-deep">
            <Icon name="compass" size={16} />
            {t('home.openMap')}
          </Link>
        </div>
        <ScrollRow className="-mx-4 gap-2 px-4 pb-1 lg:mx-0 lg:px-0" label={t('explore.categoriesLabel')}>
          {(groups ?? []).map((g) => (
            <Link key={g.slug} href={mapHref(`cat=${g.slug}`)} className="chip">
              <Icon name={CATEGORY_ICON[g.slug] ?? 'leaf'} size={16} />
              {g.name}
            </Link>
          ))}
        </ScrollRow>
      </section>

      {home?.spotlight ? (
        <section className="px-4 lg:px-0" aria-label={home.spotlight.picked ? t('home.farmOfWeek') : t('home.topVerified')}>
          <SpotlightCard farm={card(home.spotlight.farm)} title={home.spotlight.picked ? t('home.farmOfWeek') : t('home.topVerified')} />
        </section>
      ) : null}

      {home && home.total === 0 ? (
        <section className="card mx-4 gap-2 lg:mx-0">
          <h2 className="text-lg font-bold">{t('home.emptyTitle', { where })}</h2>
          <p className="text-soil">{t('home.emptyBody')}</p>
          <Link href="/?county=all" className="btn-secondary w-auto self-start px-5">
            {t('home.allCounties')}
          </Link>
        </section>
      ) : null}

      {rows
        .filter((r) => r.cards.length > 0)
        .map((r) => (
          <section key={r.key} className="flex flex-col gap-3" aria-labelledby={`row-${r.key}`}>
            <div className="flex items-end justify-between gap-3 px-4 lg:px-0">
              <div className="min-w-0">
                <h2 id={`row-${r.key}`} className="text-xl font-extrabold tracking-tight">
                  {r.title}
                </h2>
                {r.note ? <p className="text-sm text-soil">{r.note}</p> : null}
              </div>
              {r.more ? (
                <Link href={r.more} className="hit shrink-0 text-sm font-bold text-sprout-deep">
                  {t('home.seeAll')} ›
                </Link>
              ) : null}
            </div>
            <ScrollRow className="snap-x scroll-px-4 gap-3 px-4 pb-1 lg:scroll-px-0 lg:px-0" label={r.title}>
              {r.cards.map((c) => (
                <HomeFarmCard key={c.farm.id} farm={card(c.farm)} sponsored={c.sponsored} row={r.key} />
              ))}
            </ScrollRow>
            {r.cards.some((c) => c.sponsored) ? (
              <p className="flex items-start gap-1.5 px-4 text-xs text-soil lg:px-0">
                <Icon name="badge" size={14} className="mt-px shrink-0" />
                {t('home.sponsoredWhy')}
              </p>
            ) : null}
          </section>
        ))}

      {topPrices.length > 0 ? (
        <section className="flex flex-col gap-3 px-4 lg:px-0" aria-labelledby="row-prices">
          <div className="flex items-end justify-between gap-3">
            <h2 id="row-prices" className="text-xl font-extrabold tracking-tight">
              {t('home.pricesTitle', { where: county?.name ?? t('prices.kenya') })}
            </h2>
            <Link href={county ? `/prices?county=${county.code}` : '/prices'} className="hit shrink-0 text-sm font-bold text-sprout-deep">
              {t('home.seeAll')} ›
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
            {topPrices.map((s) => {
              const now = s.points.at(-1)!;
              const name = products.find((p) => p.slug === s.product)?.name ?? s.product;
              return (
                <li key={`${s.product}|${s.unit}`}>
                  <Link
                    href={`/prices?${countyQ ? countyQ + '&' : ''}p=${s.product}&u=${s.unit}`}
                    className="flex flex-col rounded-2xl border border-line bg-surface p-3"
                  >
                    <span className="truncate text-sm text-soil">{name}</span>
                    <span className="text-lg font-extrabold tabular-nums">{kes(now.median_kes)}</span>
                    <span className="text-xs text-soil">{t('farm.per', { unit: unitName(s.unit) })}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="mx-4 flex items-center gap-4 rounded-3xl bg-ink p-5 text-white lg:mx-0 lg:p-7">
        <PinSprout size={48} tone="reversed" className="shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-lg font-extrabold">{t('home.pinTitle')}</h2>
          <p className="text-sm text-white/80">{t('home.pinBody')}</p>
        </div>
        <Link href="/my-farm/new" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-lime px-4 text-sm font-bold text-ink">
          {t('home.pinButton')}
        </Link>
      </section>
    </main>
  );
}
