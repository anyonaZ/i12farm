import { titled } from '@/lib/titles';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { CATEGORY_ICON, Icon, type IconName } from '@/components/Icon';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { ScrollRow } from '@/components/ScrollRow';
import { MarketCartBar } from '@/components/market/MarketCartBar';
import { MarketControls } from '@/components/market/MarketControls';
import { ProductCard, type ProductCardItem } from '@/components/market/ProductCard';
import {
  arrangeGrid,
  LISTING_TYPES,
  marketListings,
  marketRails,
  type ListingType,
  type MarketItem,
  type MarketSort,
} from '@/domains/market/queries';
import { listCategoryGroups, listPilotCounties } from '@/domains/reference/queries';
import { getViewer } from '@/lib/auth/viewer';
import { isDbConfigured } from '@/lib/db';
import type { Locale } from '@/i18n/config';

export const generateMetadata = titled('market', {
  description: 'Buy straight from Kenyan farms: milk, eggs, chicken, honey, vegetables, farm inputs and farm visits, with honest deals and verified farms.',
});

type Search = {
  searchParams: Promise<{ q?: string; county?: string; cat?: string; type?: string; verified?: string; sort?: string; near?: string; n?: string }>;
};

const SORTS: MarketSort[] = ['recommended', 'lowest', 'nearest', 'newest'];
const TYPE_ICON: Record<ListingType, IconName> = { produce: 'leaf', livestock: 'paw', input: 'sack', service: 'tractor', experience: 'route' };
const PAGE = 60;

// The Market (Soko): products from every published farm, no map. Browsing shows
// labelled rows (Sponsored, Hot deals, Trending, Farm visits, New) above the full
// grid; any search or filter shows the grid alone. Order is the organic farm
// score; paid listings only take labelled Sponsored slots.
export default async function MarketPage({ searchParams }: Search) {
  const sp = await searchParams;
  const t = await getTranslations();
  const locale = (await getLocale()) as Locale;

  if (!isDbConfigured) {
    return (
      <main className="mx-auto w-full px-4 pb-24 pt-10 lg:max-w-3xl">
        <h1 className="text-2xl font-extrabold">{t('market.title')}</h1>
      </main>
    );
  }

  const [viewer, groups, counties] = await Promise.all([getViewer(), listCategoryGroups(locale), listPilotCounties()]);
  const county = counties?.find((c) => String(c.code) === sp.county) ?? null;
  const group = groups?.find((g) => g.slug === sp.cat) ?? null;
  const type = LISTING_TYPES.find((x) => x === sp.type) ?? null;
  const verified = sp.verified === '1';
  const q = (sp.q ?? '').trim().slice(0, 80);
  const nearMatch = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,2}(?:\.\d+)?)$/.exec(sp.near ?? '');
  const near = nearMatch ? { lng: Number(nearMatch[1]), lat: Number(nearMatch[2]) } : null;
  const asked = SORTS.find((s) => s === sp.sort) ?? 'recommended';
  const sort: MarketSort = asked === 'nearest' && !near ? 'recommended' : asked;
  const shown = Math.min(Math.max(Number(sp.n) || PAGE, PAGE), 500);

  const items = await marketListings(viewer?.id ?? null, { county: county?.code ?? null, group: group?.slug ?? null, type, verified, q, near });
  const browsing = !q && !county && !group && !type && !verified && sort === 'recommended';
  const grid = arrangeGrid(items, sort);
  const rails = browsing ? marketRails(items) : null;

  const card = (i: MarketItem): ProductCardItem => ({
    id: i.id,
    farm: { id: i.farm_id, slug: i.farm_slug, name: i.farm_name },
    name: (locale === 'sw' ? i.product_name_sw : i.product_name_en) ?? i.title,
    category: i.category_slug ?? i.farm_categories[0],
    coverPath: i.cover_path,
    verified: i.verified,
    place: [i.place_name, i.county_name].filter((v, k, a): v is string => Boolean(v) && a.indexOf(v) === k).join(', '),
    type: i.type,
    unit: i.unit,
    price: i.price_kes,
    wasPrice: i.was_price,
    trending: i.trend !== null && i.trend >= 1.5,
    sponsored: i.sponsored,
    belowMedian: i.county_median !== null && i.price_kes !== null && i.price_kes <= i.county_median * 0.95,
    quantity: i.quantity,
    distanceKm: i.distance_km,
    rating: i.rating,
    reviews: i.review_count,
    mine: i.mine,
    adId: i.ad_id,
  });

  const params = { q, county: county ? String(county.code) : '', cat: group?.slug ?? '', type: type ?? '', verified: verified ? '1' : '', sort: sort === 'recommended' ? '' : sort, near: sort === 'nearest' && near ? sp.near! : '' };
  const href = (next: Partial<typeof params> & { n?: string }) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...params, ...next })) if (v) u.set(k, v);
    const s = u.toString();
    return s ? `/market?${s}` : '/market';
  };
  const hidden = Object.fromEntries(Object.entries({ cat: params.cat, type: params.type }).filter(([, v]) => v));

  return (
    <main className="mx-auto flex w-full flex-col gap-5 px-4 pb-40 pt-6 lg:max-w-7xl lg:px-8 lg:pb-24 lg:pt-8">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] font-extrabold tracking-tight">{t('market.title')}</h1>
          <p className="max-w-[60ch] text-soil">{t('market.subtitle')}</p>
        </div>
        <div className="lg:hidden">
          <LanguageSwitch />
        </div>
      </header>

      <MarketControls
        counties={(counties ?? []).map((c) => ({ code: c.code, name: c.name }))}
        value={{ q, county: params.county, sort, verified, near: params.near }}
        hidden={hidden}
      />

      <ScrollRow as="nav" label={t('market.categoriesLabel')} className="-mx-4 gap-2 px-4 lg:mx-0 lg:px-0">
        <Chip href={href({ cat: '' })} active={!group} icon="sprout">
          {t('market.allProducts')}
        </Chip>
        {(groups ?? []).map((g) => (
          <Chip key={g.slug} href={href({ cat: g.slug })} active={group?.slug === g.slug} icon={CATEGORY_ICON[g.categories[0]?.slug ?? ''] ?? 'leaf'}>
            {g.name}
          </Chip>
        ))}
      </ScrollRow>
      <ScrollRow label={t('market.typesLabel')} className="-mx-4 -mt-2 gap-2 px-4 lg:mx-0 lg:px-0">
        <Chip href={href({ type: '' })} active={!type} small>
          {t('market.anyType')}
        </Chip>
        {LISTING_TYPES.map((x) => (
          <Chip key={x} href={href({ type: x })} active={type === x} icon={TYPE_ICON[x]} small>
            {t(`market.types.${x}`)}
          </Chip>
        ))}
      </ScrollRow>

      {rails ? (
        <>
          <Rail id="sponsored" title={t('market.rails.sponsored')} note={t('market.rails.sponsoredNote')} icon="megaphone" items={rails.sponsored.map(card)} slot />
          <Rail id="deals" title={t('market.rails.deals')} note={t('market.rails.dealsNote')} icon="wallet" items={rails.deals.map(card)} />
          <Rail id="trending" title={t('market.rails.trending')} note={t('market.rails.trendingNote')} icon="trend" items={rails.trending.map(card)} />
          <Rail id="visits" title={t('market.rails.visits')} icon="route" items={rails.visits.map(card)} more={href({ type: 'experience' })} moreLabel={t('market.seeAll')} />
          <Rail id="fresh" title={t('market.rails.fresh')} icon="sprout" items={rails.fresh.map(card)} more={href({ sort: 'newest' })} moreLabel={t('market.seeAll')} />
        </>
      ) : null}

      <section aria-labelledby="all-products" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="all-products" className="text-lg font-extrabold">
            {browsing ? t('market.allProducts') : t('market.results', { n: items.length })}
          </h2>
          {!browsing ? (
            <Link href="/market" className="hit text-sm font-semibold text-sprout-text underline underline-offset-2">
              {t('market.clear')}
            </Link>
          ) : null}
        </div>
        {grid.length === 0 ? (
          <div className="card items-start gap-2 p-5">
            <p className="font-bold">{t('market.empty')}</p>
            <p className="text-sm text-soil">{t('market.emptyHint')}</p>
            <Link href={q ? `/?q=${encodeURIComponent(q)}` : '/'} className="btn-secondary mt-1">
              {t('market.findFarms')}
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {grid.slice(0, shown).map(({ item, slot }) => (
              <li key={`${item.id}-${slot ? 's' : 'o'}`} className="flex">
                <ProductCard p={card(item)} slot={slot} />
              </li>
            ))}
          </ul>
        )}
        {grid.length > shown ? (
          <Link href={href({ n: String(shown + PAGE) })} scroll={false} className="btn-secondary self-center">
            {t('market.showMore', { n: grid.length - shown })}
          </Link>
        ) : null}
        <p className="text-xs text-soil">{t('market.howOrdered')}</p>
      </section>

      <MarketCartBar />
    </main>
  );
}

function Chip({ href, active, icon, small, children }: { href: string; active: boolean; icon?: IconName; small?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border font-semibold ${
        small ? 'min-h-9 px-3 text-xs' : 'min-h-11 px-3.5 text-sm'
      } ${active ? 'border-forest bg-forest text-surface' : 'border-line bg-surface text-forest hover:bg-mint'}`}
    >
      {icon ? <Icon name={icon} size={small ? 14 : 16} /> : null}
      {children}
    </Link>
  );
}

function Rail({
  id,
  title,
  note,
  icon,
  items,
  slot,
  more,
  moreLabel,
}: {
  id: string;
  title: string;
  note?: string;
  icon: IconName;
  items: ProductCardItem[];
  slot?: boolean;
  more?: string;
  moreLabel?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={`rail-${id}`} className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`rail-${id}`} className="flex items-center gap-2 text-lg font-extrabold">
            <Icon name={icon} size={20} className="text-sprout-text" />
            {title}
          </h2>
          {note ? <p className="text-xs text-soil">{note}</p> : null}
        </div>
        {more && moreLabel ? (
          <Link href={more} className="hit shrink-0 text-sm font-semibold text-sprout-text">
            {moreLabel}
          </Link>
        ) : null}
      </div>
      <ScrollRow label={title} className="-mx-4 snap-x scroll-px-4 gap-3 px-4 pb-1 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {items.map((p) => (
          <ProductCard key={p.id} p={p} slot={slot} compact />
        ))}
      </ScrollRow>
    </section>
  );
}
