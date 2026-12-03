'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { saveRankingSettings, setFarmOfWeek, type RankWeights } from '@/domains/admin/actions';

const KEYS = ['verified', 'rating', 'popularity', 'nearness', 'completeness', 'reliability', 'tours'] as const;

function useRun() {
  const t = useTranslations('admin');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState('');
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setMessage(r.ok ? t('done') : t('error', { reason: r.error ?? '' }));
      router.refresh();
    });
  return { pending, message, run };
}

/** Points for each part of the organic score, and the Sponsored cap per Home row. */
export function RankingForm({ weights, sponsoredMax }: { weights: RankWeights; sponsoredMax: number }) {
  const t = useTranslations('adminHome');
  const tA = useTranslations('admin');
  const [w, setW] = useState<Record<string, string>>(Object.fromEntries(KEYS.map((k) => [k, String(weights[k] ?? 0)])));
  const [max, setMax] = useState(String(sponsoredMax));
  const { pending, message, run } = useRun();
  const total = KEYS.filter((k) => k !== 'tours').reduce((sum, k) => sum + (Number(w[k]) || 0), 0);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{t('rankingTitle')}</h2>
      <p className="text-sm text-soil">{t('rankingIntro')}</p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {KEYS.map((k) => (
          <label key={k} className="flex flex-col gap-1 text-sm font-bold">
            {t(`weights.${k}`)}
            <input
              inputMode="numeric"
              value={w[k]}
              onChange={(e) => setW({ ...w, [k]: e.target.value.replace(/\D/g, '').slice(0, 2) })}
              className="input tabular-nums"
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-soil">{t('rankingTotal', { total })}</p>
      <label className="flex flex-col gap-1 text-sm font-bold">
        {t('sponsoredMax')}
        <input
          inputMode="numeric"
          value={max}
          onChange={(e) => setMax(e.target.value.replace(/\D/g, '').slice(0, 1))}
          className="input tabular-nums"
        />
        <span className="text-xs font-normal text-soil">{t('sponsoredMaxHint')}</span>
      </label>
      <button
        type="button"
        disabled={pending}
        className="btn-primary"
        onClick={() =>
          run(() =>
            saveRankingSettings({
              weights: Object.fromEntries(KEYS.map((k) => [k, Number(w[k]) || 0])) as RankWeights,
              sponsoredMax: Number(max) || 0,
            }),
          )
        }
      >
        {tA('save')}
      </button>
      {message ? <p className="text-xs font-semibold text-soil">{message}</p> : null}
    </div>
  );
}

/** Farm of the week: one verified farm per pilot county, plus one for "all counties". */
export function FarmOfWeekForm({
  counties,
  farms,
  picks,
}: {
  counties: { code: number; name: string }[];
  farms: { id: string; name: string; county_code: number }[];
  picks: { county_code: number | null; farm_id: string | null }[];
}) {
  const t = useTranslations('adminHome');
  const { pending, message, run } = useRun();
  const scopes: { code: number | null; name: string }[] = [{ code: null, name: t('allCounties') }, ...counties];
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{t('fotwTitle')}</h2>
      <p className="text-sm text-soil">{t('fotwIntro')}</p>
      <ul className="flex flex-col gap-2.5">
        {scopes.map((c) => {
          const current = picks.find((p) => p.county_code === c.code)?.farm_id ?? '';
          const choices = farms.filter((f) => c.code === null || f.county_code === c.code);
          return (
            <li key={c.code ?? 'all'} className="flex flex-col gap-1">
              <label htmlFor={`fotw-${c.code ?? 'all'}`} className="text-sm font-bold">
                {c.name}
              </label>
              <select
                id={`fotw-${c.code ?? 'all'}`}
                defaultValue={current}
                disabled={pending}
                onChange={(e) => run(() => setFarmOfWeek(c.code, e.target.value || null))}
                className="input"
              >
                <option value="">{choices.length ? t('fotwNone') : t('fotwNoVerified')}</option>
                {choices.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
      {message ? <p className="text-xs font-semibold text-soil">{message}</p> : null}
    </div>
  );
}
