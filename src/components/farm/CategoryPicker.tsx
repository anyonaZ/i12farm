'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CATEGORY_ICON, Icon } from '@/components/Icon';

export interface PickerGroup {
  slug: string;
  name: string;
  categories: { slug: string; name: string }[];
}

/**
 * What the farm does: the 9 category groups, each opening to its activities.
 * A farm can pick several activities, from any group. Groups that already
 * had a pick start open; after that, opening and closing is the person's.
 */
export function CategoryPicker({
  groups,
  selected,
  onChange,
}: {
  groups: PickerGroup[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const t = useTranslations('categories');
  const [startOpen] = useState(() => new Set(groups.filter((g) => g.categories.some((c) => selected.includes(c.slug))).map((g) => g.slug)));
  return (
    <div className="flex flex-col gap-2">
      {groups.map((g) => {
        const picked = g.categories.filter((c) => selected.includes(c.slug)).length;
        return (
          <details key={g.slug} open={startOpen.has(g.slug) || undefined} className="group rounded-2xl border border-line bg-surface">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2.5 px-3 text-left text-sm font-bold [&::-webkit-details-marker]:hidden">
              <Icon name={CATEGORY_ICON[g.slug] ?? 'leaf'} size={22} className="shrink-0 text-sprout-deep" />
              <span className="flex-1">{g.name}</span>
              {picked ? (
                <span className="rounded-full bg-sprout/15 px-2 py-0.5 text-xs text-sprout-deep">{t('picked', { n: picked })}</span>
              ) : null}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
                className="shrink-0 text-soil transition-transform group-open:rotate-180"
              >
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="flex flex-wrap gap-2 px-3 pb-3">
              {g.categories.map((c) => {
                const on = selected.includes(c.slug);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(on ? selected.filter((x) => x !== c.slug) : [...selected, c.slug])}
                    className={`chip ${on ? 'border-sprout-deep bg-sprout/10 text-sprout-deep' : ''}`}
                  >
                    <Icon name={CATEGORY_ICON[c.slug] ?? 'leaf'} size={16} />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}
