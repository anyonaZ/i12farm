import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import type { SpotlightVet } from '@/domains/promotions/queries';
import { publicMediaUrl } from '@/lib/media-url';
import { AdTracker } from './AdTracker';

/** Paid vet spotlight at the top of the Vets tab, always labelled Sponsored. */
export async function VetSpotlight({ vets }: { vets: SpotlightVet[] }) {
  if (!vets.length) return null;
  const t = await getTranslations();
  return (
    <section className="flex flex-col gap-2" aria-label={t('ads.placements.vet_spotlight.name')}>
      {vets.map((v) => (
        <AdTracker key={v.ad_id} ad={v.ad_id} farm={v.farm_id}>
          <Link
            href={`/f/${v.slug}`}
            className="flex items-center gap-3 rounded-2xl border border-lime/70 bg-surface p-3 shadow-[0_0_0_1px_var(--color-lime)] hover:bg-mint"
          >
            <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-sprout/15 text-sprout-deep">
              {v.cover_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={publicMediaUrl(v.cover_path) ?? ''} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <Icon name="cross" size={22} />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-lime">
                <Icon name="megaphone" size={12} />
                {t('featured.badge')}
              </span>
              <span className="flex items-center gap-1 truncate font-bold">
                {v.name}
                {v.verified ? <Icon name="badge" size={14} className="shrink-0 text-sprout-deep" /> : null}
              </span>
              <span className="block truncate text-sm text-soil">
                {v.headline ?? [v.place_name, v.county_name].filter(Boolean).join(', ')}
              </span>
            </span>
            <span className="text-sprout-deep">›</span>
          </Link>
        </AdTracker>
      ))}
    </section>
  );
}
