// Light, dark or follow the device. Chosen per device (a cookie) so the server
// can paint the right colours first time, with no flash and no inline script.
// New visitors get light: easier to read outdoors in bright sun.
export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = 'i12f_theme';
export const DEFAULT_THEME: Theme = 'light';
/** Fired on window when the theme changes, so maps can redraw in the new colours. */
export const THEME_EVENT = 'i12f-theme-change';

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export function parseTheme(value: string | undefined | null): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}

/** Browser bar colours (match --color-surface in light and --color-mint in dark). */
export const BAR_LIGHT = '#FFFFFF';
export const BAR_DARK = '#0B1410';
