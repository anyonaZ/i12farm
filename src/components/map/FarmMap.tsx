'use client';

import { MapPin } from '@/components/Logo';
import { mapColors, pinColours } from '@/lib/theme-colors';
import { fieldPinSvg, markerWidth } from '@/lib/field-pin';
import { resolvedTheme, useResolvedTheme } from '@/lib/use-theme';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MlMap, MapLayerMouseEvent, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// Free vector tiles, no API key (https://openfreemap.org). Swap for a
// self-hosted style URL if the pilot needs guaranteed uptime.
// Dark map when the app is dark (chosen, or "Same as device" on a dark device);
// the light map if the dark style can't be fetched.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

// Browsers without WebGL get a plain image-tile map instead (Leaflet).
const RasterMap = dynamic(() => import('./RasterMap'), { ssr: false });
// Google Maps when a key is configured; the free maps above are the fallback.
const GoogleMap = dynamic(() => import('./GoogleMap'), { ssr: false });
const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
let googleFailed = false; // once Google fails on this page, don't try it again

// When the map style can't be downloaded, pins still draw on a plain background.
const offlineStyle = (): StyleSpecification => ({
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': mapColors().background } }],
});

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

// One download of each style per page load, shared by every map; 8 s limit.
const stylePromises: Partial<Record<'light' | 'dark', Promise<StyleSpecification | null>>> = {};
function loadStyle(): Promise<StyleSpecification | null> {
  const theme = resolvedTheme();
  const get = (url: string) =>
    fetch(url, { signal: AbortSignal.timeout(8000) })
      .then((r) => (r.ok ? (r.json() as Promise<StyleSpecification>) : null))
      .catch(() => null);
  stylePromises[theme] ??= (theme === 'dark' ? get(DARK_STYLE_URL).then((s) => s ?? get(STYLE_URL)) : get(STYLE_URL)).then((style) => {
    if (!style) delete stylePromises[theme]; // try again on the next map
    return style;
  });
  return stylePromises[theme];
}

export interface MapPoint {
  id: string;
  lng: number;
  lat: number;
  verified?: boolean;
}

export interface Bounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export type FarmMapProps = Props;

interface Props {
  center: [number, number];
  zoom: number;
  points?: MapPoint[];
  selectedId?: string | null;
  interactive?: boolean;
  /** Pin-drop mode: a fixed pin sits in the centre and the map moves under it. */
  centerPin?: boolean;
  onSelect?: (id: string | null) => void;
  onMoveEnd?: (bounds: Bounds, zoom: number) => void;
  onCenterChange?: (lng: number, lat: number) => void;
  /** Change this value to fly the map to `center` / `zoom` again. */
  flyKey?: string | number;
  /** Fit these points (with padding) instead of using center/zoom when it changes. */
  fitKey?: string | number;
  fitPoints?: [number, number][];
  padding?: { top: number; bottom: number; left: number; right: number };
  className?: string;
  label: string;
}

function toGeoJSON(points: MapPoint[], selectedId: string | null | undefined) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((p) => ({
      type: 'Feature' as const,
      id: p.id,
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
      properties: { id: p.id, verified: Boolean(p.verified), selected: p.id === selectedId },
    })),
  };
}

export function FarmMap(props: Props) {
  const locale = useLocale();
  // Pins and tiles take their colours when the map is made, so a new theme makes a new map.
  const theme = useResolvedTheme();
  const [mode, setMode] = useState<'google' | 'vector' | 'raster' | null>(null);
  useEffect(() => {
    const free = webglAvailable() ? 'vector' : 'raster';
    setMode(GOOGLE_KEY && !googleFailed ? 'google' : free);
  }, []);
  if (mode === 'google')
    return (
      <GoogleMap
        key={theme}
        {...props}
        locale={locale}
        onFail={() => {
          googleFailed = true;
          setMode(webglAvailable() ? 'vector' : 'raster');
        }}
      />
    );
  if (mode === 'raster') return <RasterMap key={theme} {...props} />;
  return <VectorMap key={theme} {...props} active={mode === 'vector'} onFail={() => setMode('raster')} />;
}

function VectorMap({
  active,
  onFail,
  center,
  zoom,
  points = [],
  selectedId,
  interactive = true,
  centerPin = false,
  onSelect,
  onMoveEnd,
  onCenterChange,
  flyKey,
  fitKey,
  fitPoints,
  padding,
  className,
  label,
}: Props & { active: boolean; onFail: () => void }) {
  const t = useTranslations('map');
  const [offline, setOffline] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const ready = useRef(false);
  const latest = useRef({ points, selectedId, onSelect, onMoveEnd, onCenterChange, padding, fitPoints });
  latest.current = { points, selectedId, onSelect, onMoveEnd, onCenterChange, padding, fitPoints };

  // Create the map once. maplibre-gl is loaded on demand so it never weighs
  // down pages that don't show a map.
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      const [maplibregl, style] = await Promise.all([import('maplibre-gl'), loadStyle()]);
      // The worker file is copied to /public at build time (scripts/copy-map-worker.mjs).
      if (!maplibregl.getWorkerUrl().includes('/vendor/maplibre/')) {
        maplibregl.setWorkerUrl(`/vendor/maplibre/maplibre-gl-worker-${maplibregl.getVersion()}.js`);
      }
      if (cancelled || !container.current) return;
      if (!style) setOffline(true);
      let map: MlMap;
      try {
        map = new maplibregl.Map({
          container: container.current,
          style: style ?? offlineStyle(),
          center,
          zoom,
          interactive,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          maxBounds: [
            [28, -12],
            [46, 8],
          ],
        });
      } catch {
        // WebGL present but unusable (blocked context, driver issue): use the image-tile map.
        onFail();
        return;
      }
      map.touchZoomRotate.disableRotation();
      mapRef.current = map;

      map.on('load', async () => {
        // Farm pins are the Field Pin mark (brand guide: map markers), drawn once per
        // look: normal or selected (bigger), each with or without the verified tick.
        await addPinImages(map);
        if (cancelled) return;
        map.addSource('farms', {
          type: 'geojson',
          data: toGeoJSON(latest.current.points, latest.current.selectedId),
          cluster: true,
          clusterRadius: 48,
          clusterMaxZoom: 12,
        });
        map.addLayer({
          id: 'cluster-halo',
          type: 'circle',
          source: 'farms',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': mapColors().clusterHalo,
            'circle-opacity': 0.28,
            'circle-radius': ['step', ['get', 'point_count'], 22, 10, 27, 50, 32],
          },
        });
        map.addLayer({
          id: 'clusters',
          type: 'circle',
          source: 'farms',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': mapColors().cluster,
            'circle-radius': ['step', ['get', 'point_count'], 16, 10, 21, 50, 26],
          },
        });
        if (style)
          map.addLayer({
            id: 'cluster-count',
            type: 'symbol',
            source: 'farms',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 13,
              'text-allow-overlap': true,
            },
            paint: { 'text-color': '#ffffff' },
          });
        map.addLayer({
          id: 'farm-points',
          type: 'symbol',
          source: 'farms',
          filter: ['!', ['has', 'point_count']],
          layout: {
            'icon-image': [
              'case',
              ['get', 'selected'],
              ['case', ['get', 'verified'], 'pin-selected-verified', 'pin-selected'],
              ['case', ['get', 'verified'], 'pin-verified', 'pin'],
            ],
            'icon-anchor': 'bottom',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            // The selected farm draws last, on top of its neighbours.
            'symbol-sort-key': ['case', ['get', 'selected'], 1, 0],
          },
        });
        ready.current = true;
        // The newest points: a fit asked for while the map was still loading isn't lost.
        if (latest.current.fitPoints?.length) fit(map, latest.current.fitPoints, latest.current.padding);
      });

      if (interactive) {
        map.on('click', 'clusters', async (e: MapLayerMouseEvent) => {
          const feature = e.features?.[0];
          if (!feature) return;
          const source = map.getSource('farms') as GeoJSONSource;
          const nextZoom = await source.getClusterExpansionZoom(feature.properties?.cluster_id as number);
          map.easeTo({ center: (feature.geometry as GeoJSON.Point).coordinates as [number, number], zoom: nextZoom + 0.5 });
        });
        map.on('click', 'farm-points', (e: MapLayerMouseEvent) => {
          const id = e.features?.[0]?.properties?.id as string | undefined;
          if (id) latest.current.onSelect?.(id);
        });
        map.on('click', (e) => {
          const hits = map.queryRenderedFeatures(e.point, { layers: ['farm-points', 'clusters'] });
          if (hits.length === 0) latest.current.onSelect?.(null);
        });
        for (const layer of ['clusters', 'farm-points']) {
          map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
          map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
        }
      }

      const report = () => {
        const b = map.getBounds();
        latest.current.onMoveEnd?.({ west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() }, map.getZoom());
        const c = map.getCenter();
        latest.current.onCenterChange?.(c.lng, c.lat);
      };
      map.on('moveend', report);
      map.once('idle', report);
      if (centerPin) {
        map.on('move', () => {
          const c = map.getCenter();
          latest.current.onCenterChange?.(c.lng, c.lat);
        });
      }
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      ready.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Keep the pins in sync with the data.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    (map.getSource('farms') as GeoJSONSource | undefined)?.setData(toGeoJSON(points, selectedId));
  }, [points, selectedId]);

  useEffect(() => {
    if (flyKey === undefined) return;
    mapRef.current?.flyTo({ center, zoom, essential: true, padding: latest.current.padding });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyKey]);

  useEffect(() => {
    if (fitKey === undefined || !fitPoints?.length) return;
    const map = mapRef.current;
    if (map && ready.current) fit(map, fitPoints, latest.current.padding);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  return (
    <div className={positioned(className)}>
      {/* inline style: maplibre-gl.css sets .maplibregl-map { position: relative }, which would collapse the box */}
      <div ref={container} style={{ position: 'absolute', inset: 0 }} role="region" aria-label={label} />
      {offline ? (
        <div className="absolute inset-x-0 z-10 flex justify-center px-4" style={{ top: (padding?.top ?? 8) + 4 }}>
          <p
            role="status"
            className="flex items-center gap-2 rounded-full bg-surface/95 px-3 py-1.5 text-xs font-semibold text-forest shadow"
          >
            {t('offline')}
            <button type="button" className="hit font-bold text-sprout-deep underline" onClick={() => window.location.reload()}>
              {t('retry')}
            </button>
          </p>
        </div>
      ) : null}
      {centerPin ? (
        <MapPin height={54} className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full drop-shadow-md" />
      ) : null}
    </div>
  );
}

async function addPinImages(map: MlMap) {
  const colours = pinColours();
  const looks: [string, number, boolean][] = [
    ['pin', 34, false],
    ['pin-verified', 34, true],
    ['pin-selected', 46, false],
    ['pin-selected-verified', 46, true],
  ];
  await Promise.all(
    looks.map(async ([name, height, verified]) => {
      const img = new Image(markerWidth(height) * 2, height * 2);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fieldPinSvg({ height, colours, verified, scale: 2 }))}`;
      await img.decode().catch(() => undefined);
      if (!map.hasImage(name)) map.addImage(name, img, { pixelRatio: 2 });
    }),
  );
}

function fit(map: MlMap, pts: [number, number][], padding?: Props['padding']) {
  if (pts.length === 1) {
    map.flyTo({ center: pts[0], zoom: 13, padding });
    return;
  }
  let w = 180,
    e = -180,
    s = 90,
    n = -90;
  for (const [lng, lat] of pts) {
    w = Math.min(w, lng);
    e = Math.max(e, lng);
    s = Math.min(s, lat);
    n = Math.max(n, lat);
  }
  map.fitBounds(
    [
      [w, s],
      [e, n],
    ],
    { padding: padding ?? 48, maxZoom: 12.5, duration: 700 },
  );
}

/** The map fills its box with absolutely positioned layers, so the box must be
 * positioned. Callers that already position it (Explore uses "absolute inset-0")
 * keep theirs: adding "relative" as well would collapse the box to 0 px high. */
function positioned(className: string | undefined): string {
  return /(^|\s)(absolute|fixed|relative|sticky)(\s|$)/.test(className ?? '') ? (className ?? '') : `relative ${className ?? ''}`;
}
