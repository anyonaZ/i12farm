import { titled } from '@/lib/titles';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { AD_PLACEMENTS, adStats, getAdSettings, listFarmAds, type AdPlacement } from '@/domains/promotions/queries';
import { listPilotCounties } from '@/domains/reference/queries';
import { requireViewer } from '@/lib/auth/viewer';
import { withUser } from '@/lib/db';
import { pesiMode } from '@/lib/pesi';
import { displayPhone } from '@/lib/phone';
import { AdList } from './AdList';
import { PromoteForm } from './PromoteForm';

export const generateMetadata = titled('featureFarm', { robots: { index: false } });

export default async function PromotePage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  const viewer = await requireViewer(`/my-farm/promote/${farmId}`);
  if (!/^[0-9a-f-]{36}$/.test(farmId)) notFound();
  const locale = await getLocale();
  const [farm] = await withUser(
    viewer.id,
    (tx) => tx<
      {
        id: string;
        name: string;
        county_code: number;
        county_name: string;
        verified: boolean;
        is_vet: boolean;
        phone: string | null;
        mine: boolean;
      }[]
    >`
    select f.id, f.name, f.county_code, c.name as county_name, f.verified_at is not null as verified,
           'vet-services' = any (f.categories) as is_vet,
           coalesce(f.whatsapp, f.phone_public) as phone, public.can_manage_farm(f.id) as mine
    from public.farms f join public.counties c on c.code = f.county_code
    where f.id = ${farmId} and f.status = 'published'`,
  );
  if (!farm?.mine) notFound();

  const [t, settings, ads, counties, products, starts, stats] = await Promise.all([
    getTranslations('ads'),
    getAdSettings(),
    listFarmAds(viewer, farm.id),
    listPilotCounties(),
    withUser(
      viewer.id,
      (tx) => tx<{ id: string; title: string; name_en: string | null; name_sw: string | null }[]>`
      select l.id, l.title, p.name_en, p.name_sw
      from public.listings l left join public.products p on p.slug = l.product_slug
      where l.farm_id = ${farm.id} and l.status = 'active' and l.price_kes is not null
      order by l.created_at`,
    ),
    withUser(
      viewer.id,
      (tx) => tx<{ placement: AdPlacement; at: string }[]>`
      select x.placement, public.ad_slot_start(x.placement, ${farm.county_code}::smallint, now())::text as at
      from unnest(${AD_PLACEMENTS}::text[]) as x(placement)`,
    ),
    adStats(viewer, farmId),
  ]);
  const now = Date.now();
  const nextStarts = Object.fromEntries(starts.map((s) => [s.placement, new Date(s.at).getTime() > now + 60_000 ? s.at : null]));

  return (
    <main className="mx-auto w-full flex flex-col gap-4 px-4 pb-28 pt-6 lg:max-w-2xl lg:px-8 lg:pb-16 lg:pt-10">
      <header className="flex items-center gap-3">
        <Link
          href="/my-farm"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface"
          aria-label={t('back')}
        >
          <Icon name="back" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold">{t('title')}</h1>
          <p className="truncate text-sm text-soil">{farm.name}</p>
        </div>
      </header>
      <section className="card flex-row items-start gap-3 border-ink bg-ink text-white">
        <Icon name="star" size={22} className="mt-0.5 shrink-0 fill-lime text-lime" />
        <p className="text-sm">{settings.requireReview ? t('intro') : t('introNoReview')}</p>
      </section>

      {ads.length ? (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-lg font-bold">{t('yourAds')}</h2>
          <AdList
            farmId={farm.id}
            ads={ads}
            stats={stats}
            defaultPhone={displayPhone(farm.phone ?? viewer.contactPhone ?? (viewer.phone ? '+' + viewer.phone : ''))}
            simulate={pesiMode === 'simulate'}
          />
        </section>
      ) : null}

      <PromoteForm
        farm={{
          id: farm.id,
          county_code: farm.county_code,
          county_name: farm.county_name,
          verified: farm.verified,
          isVet: farm.is_vet,
        }}
        products={products.map((p) => ({
          id: p.id,
          name: p.title || (locale === 'sw' ? p.name_sw : p.name_en) || p.id,
        }))}
        counties={counties ?? []}
        settings={settings}
        nextStarts={nextStarts}
      />
    </main>
  );
}
