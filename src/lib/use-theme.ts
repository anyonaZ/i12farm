'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { BAR_DARK, BAR_LIGHT, parseTheme, THEME_COOKIE, THEME_EVENT, type Theme } from '@/lib/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The theme chosen for this device, as the server put it on <html data-theme>. */
export function readTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  return parseTheme(document.documentElement.dataset.theme);
}

/** What is on screen right now: light or dark ("system" resolved against the device). */
export function resolvedTheme(): 'light' | 'dark' {
  const theme = readTheme();
  if (theme === 'system') return typeof window !== 'undefined' && window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
  return theme;
}

function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia(DARK_QUERY);
  window.addEventListener(THEME_EVENT, onChange);
  mq.addEventListener('change', onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    mq.removeEventListener('change', onChange);
  };
}

/** Light or dark as shown; re-renders when the choice or the device setting changes. */
export function useResolvedTheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, resolvedTheme, () => 'light');
}

/** The stored choice (light, dark or system) and a setter that applies it at once. */
export function useThemeChoice(): [Theme, (next: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'light' as Theme);
  const set = useCallback((next: Theme) => {
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    document.documentElement.dataset.theme = next;
    syncBrowserBar(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);
  return [theme, set];
}

/** Keep the phone's browser bar in step without reloading the page. */
function syncBrowserBar(theme: Theme) {
  const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
  if (theme === 'system') {
    // Two tags, one per device mode (as the server renders them for "system").
    const [first, second] = metas;
    if (first && second) {
      first.content = BAR_LIGHT;
      first.media = '(prefers-color-scheme: light)';
      second.content = BAR_DARK;
      second.media = '(prefers-color-scheme: dark)';
    } else if (first) {
      first.content = window.matchMedia(DARK_QUERY).matches ? BAR_DARK : BAR_LIGHT;
      first.removeAttribute('media');
    }
    return;
  }
  for (const meta of metas) {
    meta.content = theme === 'dark' ? BAR_DARK : BAR_LIGHT;
    meta.removeAttribute('media');
  }
}
