// The Field Pin, the i12farm master logo (brand/BRAND-GUIDE.md: "Mark only ...
// map markers"), as the geometry the logo and the map pins share. Map
// libraries take an SVG string or image, so this file draws it as a string;
// the React logo (components/Logo.tsx) uses the same paths.

export const FIELD_PIN_PATH = 'M32 5C20.2 5 10.8 14.3 10.8 25.9 10.8 40.6 32 59 32 59S53.2 40.6 53.2 25.9C53.2 14.3 43.8 5 32 5Z';
export const FIELD_PIN_ROWS = [
  'M2 37.4C16 33.2 48 33.2 62 37.4',
  'M32 36.6V64',
  'M26.2 36.8 18.5 64',
  'M37.8 36.8 45.5 64',
  'M20.6 37.3 4 62',
  'M43.4 37.3 60 62',
];

/**
 * Map marker box: the pin plus a thin outline (so it stands out on any map)
 * and room for the verified badge. Symmetric about x = 32, so the pin's tip
 * (32, 59) sits at the bottom centre: anchor markers at the bottom middle.
 */
export const MARKER_VIEWBOX = { x: 5, y: 2.5, w: 54, h: 58 };
export const markerWidth = (height: number) => Math.round((height * MARKER_VIEWBOX.w) / MARKER_VIEWBOX.h);

export interface PinColours {
  pin: string;
  rows: string;
  sun: string;
  outline: string;
  badge: string;
  badgeTick: string;
}

let uid = 0;

/** A farm marker as an SVG string: the Field Pin; a tick badge for verified farms. */
export function fieldPinSvg(opts: { height: number; colours: PinColours; verified?: boolean; scale?: number }): string {
  const { height, colours: c, verified = false, scale = 1 } = opts;
  const id = `fp${++uid}`;
  const v = MARKER_VIEWBOX;
  const w = markerWidth(height);
  const rows = FIELD_PIN_ROWS.map((d) => `<path d="${d}"/>`).join('');
  const badge = verified
    ? `<circle cx="50.5" cy="11.5" r="7.2" fill="${c.badge}" stroke="${c.outline}" stroke-width="2"/>` +
      `<path d="M47 11.6l2.4 2.4 4.6-4.8" fill="none" stroke="${c.badgeTick}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
    : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${height * scale}" viewBox="${v.x} ${v.y} ${v.w} ${v.h}">` +
    `<defs><clipPath id="${id}p"><path d="${FIELD_PIN_PATH}"/></clipPath><clipPath id="${id}s"><rect width="64" height="34.2"/></clipPath></defs>` +
    `<path d="${FIELD_PIN_PATH}" fill="${c.pin}" stroke="${c.outline}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="${FIELD_PIN_PATH}" fill="${c.pin}"/>` +
    `<circle cx="32" cy="34" r="10.5" fill="${c.sun}" clip-path="url(#${id}s)"/>` +
    `<g clip-path="url(#${id}p)" fill="none" stroke="${c.rows}" stroke-width="2.7" stroke-linecap="round">${rows}</g>` +
    badge +
    `</svg>`
  );
}
