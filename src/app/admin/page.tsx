import { titled } from '@/lib/titles';
import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Icon } from '@/components/Icon';
import { ScrollRow } from '@/components/ScrollRow';
import { adminFarmRanking, adminListFarms, adminListUsers, adminMoney } from '@/domains/admin/queries';
import { requireRole } from '@/lib/auth/viewer';
import { kes } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { getInsights } from '@/domains/admin/insights';
import { withUser } from '@/lib/db';
import {
  CommissionForm,
  FarmVerifyButton,
  PayoutForm,
  PayoutImport,
  PesiFeesForm,
  RefundForm,
  TradeSettingsForm,
  UpkeepButton,
  UserRow,
} from './AdminControls';
import { adminListAds, getAdSettings } from '@/domains/promotions/queries';
import { AdsAdmin } from './AdsAdmin';
import { BooksAdmin } from './BooksAdmin';
import { adminListBooks } from '@/domains/books/queries';
import { listCategoryGroups } from '@/domains/reference/queries';
import type { Locale } from '@/i18n/config';
import { getLocale } from 'next-intl/server';
import { RankingForm } from './FarmRanking';
import { headers } from 'next/headers';
import { clientAddress, trustedProxyHops } from '@/lib/client-ip';
import { InsightsView } from './Insights';
import { ReportedFarms } from './ReportedFarms';
import { VetRequestsView } from './VetRequests';

export const generateMetadata = titled('admin', { robots: { index: false } });

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; all?: string; days?: string }>;
}) {
  const viewer = await requireRole('admin', '/admin');
  const { q = '', tab: tabParam, all, days: daysParam } = await searchParams;
  const TABS = ['insights', 'people', 'farms', 'money', 'ads', 'books', 'vets', 'settings'] as const;
  // An old or mistyped link (?tab=orders) opens People instead of an empty page.
  const tab = (TABS as readonly string[]).includes(tabParam ?? '') ? (tabParam as (typeof TABS)[number]) : 'people';
  const days = daysParam === '90' ? 90 : daysParam === '7' ? 7 : 30;
  const t = await getTranslations('admin');
  const tp = await getTranslations('payouts');
  const format = await getFormatter();
  const money = tab === 'money' ? await adminMoney(viewer) : null;
  const insights = tab === 'insights' ? await getInsights(viewer, days) : null;
  const settings =
    tab === 'settings'
      ? Object.fromEntries(
          (await withUser(viewer.id, (tx) => tx<{ key: string; value: unknown }[]>`select key, value from public.platform_settings`)).map(
            (r) => [r.key, r.value],
          ),
        )
      : null;
  const ranking = tab === 'settings' ? await adminFarmRanking(viewer) : null;
  const ads = tab === 'ads' ? await Promise.all([adminListAds(viewer), getAdSettings()]) : null;
  const books =
    tab === 'books'
      ? await Promise.all([adminListBooks(viewer), listCategoryGroups((await getLocale()) as Locale).then((g) => g ?? [])])
      : null;
  const ta = await getTranslations('adminAds');
  const tb = await getTranslations('adminBooks');
  const th = await getTranslations('adminHome');
  const tabs = [
    { key: 'insights', label: t('insights'), icon: 'chart' as const },
    { key: 'people', label: t('users'), icon: 'user' as const },
    { key: 'farms', label: t('farms'), icon: 'badge' as const },
    { key: 'money', label: t('money'), icon: 'wallet' as const },
    { key: 'ads', label: ta('tab'), icon: 'star' as const },
    { key: 'books', label: tb('tab'), icon: 'library' as const },
    { key: 'vets', label: t('vetsTab'), icon: 'cross' as const },
    { key: 'settings', label: t('settings'), icon: 'clipboard' as const },
  ];

  return (
    <main className="mx-auto w-full flex flex-col gap-4 px-4 pb-24 pt-6 lg:max-w-5xl lg:px-8 lg:pb-16 lg:pt-10">
      <header className="flex items-center gap-3">
        <Link href="/my-farm" className="grid size-11 place-items-center rounded-full border border-line bg-surface" aria-label={t('back')}>
          <Icon name="back" />
        </Link>
        <h1 className="text-2xl font-extrabold">{t('title')}</h1>
      </header>
      <ScrollRow as="nav" className="-mx-4 gap-1.5 px-4 pb-1 lg:mx-0 lg:px-0" label={t('title')}>
        {tabs.map((x) => (
          <Link
            key={x.key}
            href={`/admin?tab=${x.key}`}
            aria-current={tab === x.key ? 'page' : undefined}
            className={`flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-bold ${tab === x.key ? 'border-forest bg-forest text-surface' : 'border-line bg-surface text-soil'}`}
          >
            <Icon name={x.icon} size={16} />
            {x.label}
          </Link>
        ))}
      </ScrollRow>

      {tab === 'vets' ? <VetRequestsView viewer={viewer} /> : null}
      {ads ? <AdsAdmin ads={ads[0]} settings={ads[1]} /> : null}
      {books ? <BooksAdmin books={books[0]} shelves={books[1].map((g) => ({ slug: g.slug, name: g.name }))} /> : null}

      {tab === 'people' ? (
        <>
          <form className="flex gap-2" action="/admin">
            <input type="hidden" name="tab" value="people" />
            <label htmlFor="admin-q" className="sr-only">
              {t('search')}
            </label>
            <input id="admin-q" name="q" defaultValue={q} placeholder={t('search')} className="input" />
            <button type="submit" className="btn-secondary w-auto px-4">
              {t('searchButton')}
            </button>
          </form>
          <ul className="flex flex-col gap-2.5">
            {(await adminListUsers(viewer, q)).map((u) => (
              <UserRow
                key={u.id}
                user={{
                  ...u,
                  phoneDisplay: u.phone ? displayPhone('+' + u.phone) : null,
                  joined: format.relativeTime(new Date(u.created_at)),
                  lastSeen: u.last_sign_in_at ? format.relativeTime(new Date(u.last_sign_in_at)) : null,
                }}
                isSelf={u.id === viewer.id}
              />
            ))}
          </ul>
        </>
      ) : null}

      {tab === 'farms' ? (
        <>
          <ReportedFarms viewer={viewer} />
          <Link
            href={all ? '/admin?tab=farms' : '/admin?tab=farms&all=1'}
            className="inline-flex min-h-11 items-center self-start text-sm font-bold text-sprout-deep"
          >
            {all ? t('farms') : t('allFarms')}
          </Link>
          <ul className="flex flex-col gap-2">
            {(await adminListFarms(viewer, !all)).map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3">
                <span className="min-w-0">
                  <Link href={`/f/${f.slug}`} className="flex min-h-11 items-center truncate font-bold underline-offset-2 hover:underline">
                    {f.name}
                  </Link>
                  <span className="block truncate text-sm text-soil">
                    {[f.farmer_name, f.place_name, f.county_name].filter(Boolean).join(' · ')}
                  </span>
                  <span className="block truncate text-xs text-soil">
                    {f.managed_by_name ? t('enrolledBy', { name: f.managed_by_name }) : ''}
                    {f.owner_claimed ? ` · ${t('claimed')}` : ''}
                  </span>
                </span>
                <FarmVerifyButton farmId={f.id} farmName={f.name} verified={f.verified} />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {money ? (
        <>
          <dl className="grid grid-cols-3 gap-2">
            {[
              [t('paidOrders'), String(money.totals.paid_orders)],
              [t('gmv'), kes(money.totals.gmv)],
              [t('commissionEarned'), kes(money.totals.commission)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse rounded-2xl bg-surface p-3">
                <dt className="text-xs text-soil">{label}</dt>
                <dd className="text-lg font-extrabold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <Link href="/admin/payouts" className="card flex-row items-center justify-between gap-3 hover:border-sprout">
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint text-sprout-deep">
                <Icon name="wallet" />
              </span>
              <span className="min-w-0">
                <b className="block">{tp('adminTitle')}</b>
                <span className="text-sm text-soil">{tp('adminIntro')}</span>
              </span>
            </span>
            <span className="shrink-0 font-bold text-sprout-deep">{tp('open')} ›</span>
          </Link>
          <p className="text-sm text-soil">{tp('manualNote')}</p>
          <section className="card gap-3">
            <h2 className="text-lg font-bold">{t('payouts')}</h2>
            {money.payouts.length === 0 ? <p className="text-sm text-soil">{t('noPayouts')}</p> : null}
            {money.payouts.map((p) => (
              <div key={p.farm_id} className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <b className="block truncate">{p.farm_name}</b>
                    <span className="text-sm text-soil">M-Pesa {p.payout_phone ? displayPhone(p.payout_phone) : '—'}</span>
                  </span>
                  <b className="tabular-nums">{kes(p.due_kes)}</b>
                </div>
                <PayoutForm farmId={p.farm_id} due={p.due_kes} />
              </div>
            ))}
          </section>
          <section className="card gap-3">
            <h2 className="text-lg font-bold">{t('refunds')}</h2>
            {money.refunds.length === 0 ? <p className="text-sm text-soil">{t('noRefunds')}</p> : null}
            {money.refunds.map((r) => (
              <div key={r.order_id} className="flex flex-col gap-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
                <div className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <Link href={`/orders/${r.number}`} className="block truncate font-bold">
                      #{r.number} · {r.farm_name}
                    </Link>
                    <span className="text-sm text-soil">M-Pesa {displayPhone('+' + r.buyer_phone)}</span>
                  </span>
                  <b className="tabular-nums">{kes(r.due_kes)}</b>
                </div>
                <RefundForm orderId={r.order_id} />
              </div>
            ))}
          </section>
          <section className="card gap-3">
            <h2 className="text-lg font-bold">{t('csvTitle')}</h2>
            <p className="text-sm text-soil">{t('csvHint')}</p>
            <a href="/admin/export/payouts.csv" className="btn-secondary">
              {t('downloadCsv')}
            </a>
            <PayoutImport />
          </section>
        </>
      ) : null}
      {insights ? <InsightsView data={insights} /> : null}

      {settings ? (
        <>
          <section className="card gap-3">
            <CommissionForm percent={Number(settings.commission_bps ?? 1000) / 100} />
          </section>
          <section className="card gap-3">
            <TradeSettingsForm
              autoCompleteDays={Number(settings.auto_complete_days ?? 3)}
              unpaidHours={Number(settings.unpaid_cancel_hours ?? 48)}
              declineHours={Number(settings.paid_decline_hours ?? 36)}
            />
          </section>
          <section className="card gap-3">
            <PesiFeesForm collection={settings.pesi_collection_fee as never} payout={settings.pesi_payout_fees as never} />
          </section>
          <section className="card gap-3">
            <UpkeepButton />
          </section>
          <NetworkCheck t={t} />
          {ranking ? (
            <>
              <section className="card gap-3">
                <RankingForm
                  weights={
                    (settings.rank_weights as never) ?? {
                      verified: 20,
                      rating: 10,
                      popularity: 25,
                      nearness: 20,
                      completeness: 15,
                      reliability: 10,
                      tours: 5,
                    }
                  }
                />
              </section>
              <section className="card gap-3">
                <h2 className="text-lg font-bold">{th('previewTitle')}</h2>
                <p className="text-sm text-soil">{th('previewIntro')}</p>
                <div className="-mx-5 overflow-x-auto px-5">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="text-left text-xs text-soil">
                        <th className="py-1.5 pr-2 font-semibold">{th('farm')}</th>
                        {(['trust', 'popularity', 'nearness', 'completeness', 'reliability'] as const).map((k) => (
                          <th key={k} className="px-1.5 py-1.5 text-right font-semibold">
                            {th(`parts.${k}`)}
                          </th>
                        ))}
                        <th className="px-1.5 py-1.5 text-right font-semibold">{th('score')}</th>
                        <th className="py-1.5 pl-2 font-semibold">{th('flags')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ranking.map((r) => (
                        <tr key={r.farm_id} className="border-t border-line">
                          <td className="max-w-48 truncate py-1.5 pr-2">
                            <b>{r.name}</b> <span className="text-soil">· {r.county_name}</span>
                          </td>
                          {[r.trust, r.popularity, r.nearness, r.completeness, r.reliability].map((v, i) => (
                            <td key={i} className="px-1.5 py-1.5 text-right tabular-nums">
                              {v.toFixed(1)}
                            </td>
                          ))}
                          <td className="px-1.5 py-1.5 text-right font-bold tabular-nums">{r.score.toFixed(1)}</td>
                          <td className="py-1.5 pl-2 text-xs text-soil">
                            {[
                              r.verified ? th('flagVerified') : null,
                              r.has_tours ? th('flagTours') : null,
                              r.featured ? th('flagSponsored') : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : null}
        </>
      ) : null}
    </main>
  );
}

/** Shows the address the app uses for limits, so a wrong TRUSTED_PROXY_HOPS is easy to spot. */
async function NetworkCheck({ t }: { t: Awaited<ReturnType<typeof getTranslations<'admin'>>> }) {
  const h = await headers();
  const ip = clientAddress(h);
  const chain = h.get('x-forwarded-for') ?? '';
  return (
    <section className="card gap-2">
      <h2 className="font-display text-lg font-bold">{t('networkTitle')}</h2>
      <p className="text-sm">{t('networkSeen', { ip: ip ?? t('networkUnknown') })}</p>
      <p className="text-sm text-soil">{t('networkChain', { chain: chain || '-' })}</p>
      <p className="text-sm text-soil">{t('networkHint', { hops: trustedProxyHops() })}</p>
    </section>
  );
}
