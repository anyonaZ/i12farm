'use client';

import { useTranslations } from 'next-intl';
import { Icon, type IconName } from '@/components/Icon';
import { track } from '@/lib/analytics/track';
import { THEMES, type Theme } from '@/lib/theme';
import { useThemeChoice } from '@/lib/use-theme';

const ICON: Record<Theme, IconName> = { light: 'sun', dark: 'moon', system: 'device' };

/**
 * full: the three choices side by side (Account page).
 * compact: one button that steps Light → Dark → Same as device (desktop top bar,
 * sign-in page). inNav: the top-bar copy; page copies hide on desktop.
 */
export function ThemeSwitch({ variant = 'full', inNav = false }: { variant?: 'full' | 'compact'; inNav?: boolean }) {
  const t = useTranslations('theme');
  const [theme, setTheme] = useThemeChoice();

  const choose = (next: Theme) => {
    if (next === theme) return;
    track('theme.changed', { from: theme, to: next });
    setTheme(next);
  };

  if (variant === 'compact') {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    return (
      <button
        type="button"
        onClick={() => choose(next)}
        title={`${t('label')}: ${t(theme)}`}
        aria-label={`${t('label')}: ${t(theme)}. ${t('changeTo', { next: t(next) })}`}
        className={`chip min-h-tap ${inNav ? 'min-h-10' : 'lg:hidden'}`}
      >
        <Icon name={ICON[theme]} size={18} />
        <span className={inNav ? 'sr-only 2xl:not-sr-only' : ''}>{t(theme)}</span>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={t('label')} className="grid grid-cols-3 gap-2">
        {THEMES.map((option) => {
          const on = option === theme;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => choose(option)}
              className={`flex min-h-tap flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-sm font-semibold ${
                on ? 'border-sprout-deep bg-sprout/15 text-sprout-deep' : 'border-line bg-surface text-forest hover:bg-mint'
              }`}
            >
              <Icon name={ICON[option]} size={22} />
              {t(option)}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-soil">{t('hint')}</p>
    </div>
  );
}
