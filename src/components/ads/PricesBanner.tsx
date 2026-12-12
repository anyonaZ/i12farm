import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import type { PricesBannerAd } from '@/domains/promotions/queries';
import { publicMediaUrl } from '@/lib/media-url';
import { AdTracker } from './AdTracker';

/** One paid banner on the Prices page for the chosen county, labelled Sponsored. */
export async function PricesBanner({ ad }: { ad: PricesBannerAd | null }) {
  if (!ad) return null;
  const t = await getTranslations();
  return (
    <AdTracker ad={ad.ad_id} farm={ad.farm_id}>
      <Link href={`/f/${ad.slug}`} className="flex items-center gap-3 rounded-2xl bg-ink p-3 text-white hover:opacity-95">
        {ad.cover_path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={publicMediaUrl(ad.cover_path) ?? ''} alt="" className="size-14 shrink-0 rounded-xl object-cover" loading="lazy" />
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="mb-0.5 inline-flex items-center gap-1 rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold text-ink">
            <Icon name="megaphone" size={12} />
            {t('featured.badge')}
          </span>
          <span className="block font-bold">{ad.headline}</span>
          <span className="flex items-center gap-1 text-sm text-white/80">
            {ad.name}
            {ad.verified ? <Icon name="badge" size={14} className="text-lime" /> : null}
          </span>
        </span>
        <span className="text-lime">›</span>
      </Link>
    </AdTracker>
  );
}
