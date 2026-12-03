// Map libraries (MapLibre, Google) take colours as plain strings, not CSS
// variables, so read the current theme's tokens from the page when drawing.
function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Field Pin map markers: the logo's own colours (full colour on light, reversed on dark). */
export function pinColours() {
  return {
    pin: token('--logo-pin', '#047857'),
    rows: token('--logo-rows', '#ffffff'),
    sun: token('--logo-sun', '#c6f36b'),
    outline: token('--color-surface', '#ffffff'),
    badge: token('--color-lime', '#c6f36b'),
    badgeTick: '#0a1f16',
  };
}

export function mapColors() {
  return {
    pin: token('--color-sprout-deep', '#067647'),
    pinStroke: token('--color-surface', '#ffffff'),
    selected: token('--color-ink', '#0a1f16'),
    verified: token('--color-lime', '#B6F04A'),
    cluster: token('--color-cluster', '#0a1f16'),
    clusterHalo: token('--color-sprout', '#12B76A'),
    background: token('--color-map', '#e8f3ec'),
  };
}
