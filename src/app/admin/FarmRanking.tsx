'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { saveRankingSettings, type RankWeights } from '@/domains/admin/actions';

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

/** Points for each part of the organic farm score. */
export function RankingForm({ weights }: { weights: RankWeights }) {
  const t = useTranslations('adminHome');
  const tA = useTranslations('admin');
  const [w, setW] = useState<Record<string, string>>(Object.fromEntries(KEYS.map((k) => [k, String(weights[k] ?? 0)])));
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
      <button
        type="button"
        disabled={pending}
        className="btn-primary"
        onClick={() =>
          run(() =>
            saveRankingSettings({
              weights: Object.fromEntries(KEYS.map((k) => [k, Number(w[k]) || 0])) as RankWeights,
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
