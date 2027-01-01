import type { Feature, FeatureCollection, Geometry, LineString, Point } from 'geojson';
import type { AddProtocolAction, StyleSpecification } from 'maplibre-gl';
import type { ImportedTrack, NationwideRailToggles, Stop, Trip } from '../types/travel';

export type BasemapId = 'openfreemap' | 'osm' | 'gsi' | 'carto' | 'carto-dark';

export interface BasemapOption {
  id: BasemapId;
  key: string;
}

interface RasterStyleConfig {
  id: string;
  tiles: string[];
  attribution: string;
  maxzoom?: number;
}

export interface NationwideRailLineLike {
  catGroup: string;
  n?: string;
  o?: string;
  color?: string;
  st?: number | string;
  km?: number | string;
  segments?: Array<Array<[number, number]>>;
}

export interface NationwideRailDatasetLike {
  lines?: NationwideRailLineLike[];
}

export interface RealRouteLike {
  distanceKm?: number | string;
  durationMin?: number | string;
  points?: Array<[number, number]>;
  lineName?: string;
}

export interface ItineraryRouteHelpers {
  getDayColor?: (dayIndex: number) => string;
  buildLegCacheKey?: (mode: string, a: Stop, b: Stop) => string;
  haversineKm?: (a: readonly [number, number], b: readonly [number, number]) => number;
  formatModeLabel?: (mode: string) => string;
  realBadge?: string;
}

export interface RailHighlightLike {
  color?: string;
  name?: string;
  segments?: Array<Array<[number, number]>>;
}

export interface FlightArcInput {
  id?: string;
  label?: string;
  color?: string;
  isPreview?: boolean;
  fromLat: number | string;
  fromLng: number | string;
  toLat: number | string;
  toLng: number | string;
}

export interface MapLibreProtocolHost {
  addProtocol?: (customProtocol: string, loadFn: AddProtocolAction) => void;
}

export const EMPTY_FC: FeatureCollection = { type: 'FeatureCollection', features: [] };

export const BASEMAP_OPTIONS: BasemapOption[] = [
  { id: 'openfreemap', key: 'map.basemapOpenFreeMap' },
  { id: 'carto-dark', key: 'map.basemapCartoDark' },
  { id: 'osm', key: 'map.basemapOsm' },
  { id: 'gsi', key: 'map.basemapGsi' },
  { id: 'carto', key: 'map.basemapCarto' },
];

export const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
export const OPENFREEMAP_DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';

function createRasterStyle({
  id,
  tiles,
  attribution,
  maxzoom = 19,
}: RasterStyleConfig): StyleSpecification {
  return {
    version: 8,
    name: id,
    sources: {
      [`raster-${id}`]: {
        type: 'raster',
        tiles,
        tileSize: 256,
        attribution,
        maxzoom,
      },
    },
    layers: [
      {
        id: `raster-layer-${id}`,
        type: 'raster',
        source: `raster-${id}`,
        minzoom: 0,
        maxzoom: 22,
      },
    ],
  };
}

export function getMapStyle(basemapId: BasemapId | string = 'openfreemap'): StyleSpecification | string {
  if (basemapId === 'carto-dark') {
    return OPENFREEMAP_DARK_STYLE_URL;
  }
  if (basemapId === 'osm') {
    return createRasterStyle({
      id: 'osm',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      attribution: '&copy; OpenStreetMap contributors',
      maxzoom: 19,
    });
  }
  if (basemapId === 'gsi') {
    return createRasterStyle({
      id: 'gsi',
      tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'],
      attribution: '&copy; 国土地理院 (GSI Japan)',
      maxzoom: 18,
    });
  }
  if (basemapId === 'carto') {
    return createRasterStyle({
      id: 'carto',
      tiles: ['https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png'],
      attribution: '&copy; 国土地理院 標準地図 (GSI Japan)',
      maxzoom: 18,
    });
  }
  return OPENFREEMAP_STYLE_URL;
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  const la = Number(lat);
  const ln = Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
}

export function toLngLat(lat: unknown, lng: unknown): [number, number] | null {
  if (!isValidLatLng(lat, lng)) return null;
  return [Number(lng), Number(lat)];
}

export function latLngPathToCoords(
  pts: ReadonlyArray<ReadonlyArray<unknown>> | null | undefined,
): Array<[number, number]> {
  if (!Array.isArray(pts)) return [];
  const out: Array<[number, number]> = [];
  for (const pt of pts) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const coord = toLngLat(pt[0], pt[1]);
    if (coord) out.push(coord);
  }
  return out;
}

export function buildNationwideRailGeoJson(
  railDataset: NationwideRailDatasetLike | null | undefined,
  toggles: Partial<NationwideRailToggles> & Record<string, boolean | undefined> = {},
): {
  solid: FeatureCollection<LineString>;
  shinkansen: FeatureCollection<LineString>;
} {
  const solidFeatures: Array<Feature<LineString>> = [];
  const shinkansenFeatures: Array<Feature<LineString>> = [];

  if (Array.isArray(railDataset?.lines)) {
    for (const ln of railDataset.lines) {
      const catId = ln.catGroup;
      if (!toggles?.[catId] || !Array.isArray(ln.segments)) continue;
      const width =
        catId === 'shinkansen' ? 4 : catId === 'jr' ? 2.6 : catId === 'metro' ? 2.8 : 2.2;
      const opacity = catId === 'shinkansen' ? 0.92 : 0.78;
      const props = {
        name: ln.n || '',
        operator: ln.o || '',
        catGroup: catId,
        color: ln.color || '#0b5cab',
        width,
        opacity,
        stations: Number(ln.st) || 0,
        km: Number(ln.km) || 0,
      };
      for (const seg of ln.segments) {
        const coords = latLngPathToCoords(seg);
        if (coords.length < 2) continue;
        const feature: Feature<LineString> = {
          type: 'Feature',
          properties: props,
          geometry: { type: 'LineString', coordinates: coords },
        };
        if (catId === 'shinkansen') {
          shinkansenFeatures.push(feature);
        } else {
          solidFeatures.push(feature);
        }
      }
    }
  }

  return {
    solid: { type: 'FeatureCollection', features: solidFeatures },
    shinkansen: { type: 'FeatureCollection', features: shinkansenFeatures },
  };
}

export function buildItineraryRoutesGeoJson(
  trip: Trip | null | undefined,
  visibleDayIds: Record<string, boolean | undefined> = {},
  realRoutesByLegKey: Record<string, RealRouteLike | null | undefined> = {},
  helpers: ItineraryRouteHelpers = {},
): {
  solid: FeatureCollection<LineString>;
  dashed: FeatureCollection<LineString>;
} {
  const {
    getDayColor = () => '#0b5cab',
    buildLegCacheKey = () => '',
    haversineKm = () => 0,
    formatModeLabel = (m: string) => m,
    realBadge = 'Road',
  } = helpers;

  const solidFeatures: Array<Feature<LineString>> = [];
  const dashedFeatures: Array<Feature<LineString>> = [];
  const days = trip?.days || [];

  days.forEach((day, dIdx) => {
    if (visibleDayIds?.[day.id] === false) return;
    const color = getDayColor(dIdx);
    const stops = (day.stops || []).filter((s) => isValidLatLng(s?.lat, s?.lng));

    for (let i = 1; i < stops.length; i += 1) {
      const a = stops[i - 1];
      const b = stops[i];
      const mode = b.modeFromPrev || 'rail';
      const legKey = buildLegCacheKey ? buildLegCacheKey(mode, a, b) : '';
      const realRoute = legKey ? realRoutesByLegKey?.[legKey] : null;
      const km = realRoute
        ? Number(realRoute.distanceKm)
        : haversineKm([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]);
      const rawPts: Array<[number, number]> =
        realRoute && Array.isArray(realRoute.points) && realRoute.points.length >= 2
          ? realRoute.points
          : [
              [Number(a.lat), Number(a.lng)],
              [Number(b.lat), Number(b.lng)],
            ];
      const coords = latLngPathToCoords(rawPts);
      if (coords.length < 2) continue;

      const isDashed = !realRoute && (mode === 'walk' || mode === 'shinkansen');
      const badgeLabel = realRoute?.lineName || realBadge;
      const suffix = realRoute ? ` · ${realRoute.durationMin}m (${badgeLabel})` : '';
      const feature: Feature<LineString> = {
        type: 'Feature',
        properties: {
          color,
          width: realRoute ? 4.5 : mode === 'walk' ? 3 : 4,
          opacity: realRoute ? 0.94 : 0.85,
          dayNumber: dIdx + 1,
          label: `D${dIdx + 1} · ${km.toFixed(1)} km · ${formatModeLabel(mode)}${suffix}`,
        },
        geometry: { type: 'LineString', coordinates: coords },
      };

      if (isDashed) {
        dashedFeatures.push(feature);
      } else {
        solidFeatures.push(feature);
      }
    }
  });

  return {
    solid: { type: 'FeatureCollection', features: solidFeatures },
    dashed: { type: 'FeatureCollection', features: dashedFeatures },
  };
}

export function buildImportedTracksGeoJson(
  importedTracks: ImportedTrack[] | null | undefined = [],
): FeatureCollection<LineString> {
  const features: Array<Feature<LineString>> = [];
  for (const trk of importedTracks || []) {
    const coords = latLngPathToCoords(trk?.points);
    if (coords.length < 2) continue;
    features.push({
      type: 'Feature',
      properties: {
        name: trk.name || 'Track',
        color: trk.color || '#0ea5e9',
        distanceKm: Number(trk.distanceKm) || 0,
      },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  return { type: 'FeatureCollection', features };
}

export function buildRailHighlightGeoJson(
  selectedRailHighlight: RailHighlightLike | null | undefined,
): FeatureCollection {
  if (!selectedRailHighlight?.segments?.length) return EMPTY_FC;
  const color = selectedRailHighlight.color || '#0b5cab';
  const name = selectedRailHighlight.name || '';
  const features: Array<Feature<LineString>> = [];
  for (const seg of selectedRailHighlight.segments) {
    const coords = latLngPathToCoords(seg);
    if (coords.length < 2) continue;
    features.push({
      type: 'Feature',
      properties: { color, name },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  return { type: 'FeatureCollection', features };
}

export function buildMeasureGeoJson(
  measurePoints: ReadonlyArray<ReadonlyArray<unknown>> = [],
): {
  line: FeatureCollection;
  points: FeatureCollection<Point>;
} {
  const coords = latLngPathToCoords(measurePoints);
  const line: FeatureCollection =
    coords.length >= 2
      ? {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: coords },
            },
          ],
        }
      : EMPTY_FC;

  const points: FeatureCollection<Point> = {
    type: 'FeatureCollection',
    features: coords.map((c, idx) => ({
      type: 'Feature',
      properties: { color: idx === 0 ? '#0d9468' : '#0b5cab' },
      geometry: { type: 'Point', coordinates: c },
    })),
  };

  return { line, points };
}

/**
 * Antimeridian-safe spherical SLERP great-circle arc generator.
 * Returns one or more [lng, lat] LineString coordinate arrays (split cleanly if crossing +/-180°).
 */
export function interpolateGreatCircleSegments(
  fromLat: number | string,
  fromLng: number | string,
  toLat: number | string,
  toLng: number | string,
  steps = 48,
): Array<Array<[number, number]>> {
  if (!isValidLatLng(fromLat, fromLng) || !isValidLatLng(toLat, toLng)) return [];
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;
  const lat1 = Number(fromLat) * toRad;
  const lon1 = Number(fromLng) * toRad;
  const lat2 = Number(toLat) * toRad;
  const lon2 = Number(toLng) * toRad;

  const x1 = Math.cos(lat1) * Math.cos(lon1);
  const y1 = Math.cos(lat1) * Math.sin(lon1);
  const z1 = Math.sin(lat1);
  const x2 = Math.cos(lat2) * Math.cos(lon2);
  const y2 = Math.cos(lat2) * Math.sin(lon2);
  const z2 = Math.sin(lat2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);

  const rawCoords: Array<[number, number]> = [];
  const count = Math.max(8, Math.min(96, Number(steps) || 48));
  for (let i = 0; i <= count; i += 1) {
    const f = i / count;
    let x: number;
    let y: number;
    let z: number;
    if (omega < 1e-6) {
      x = x1 + (x2 - x1) * f;
      y = y1 + (y2 - y1) * f;
      z = z1 + (z2 - z1) * f;
    } else {
      const sinO = Math.sin(omega);
      const a = Math.sin((1 - f) * omega) / sinO;
      const b = Math.sin(f * omega) / sinO;
      x = a * x1 + b * x2;
      y = a * y1 + b * y2;
      z = a * z1 + b * z2;
    }
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * toDeg;
    const lng = Math.atan2(y, x) * toDeg;
    rawCoords.push([Number(lng.toFixed(4)), Number(lat.toFixed(4))]);
  }

  // Split segments if adjacent points jump across the antimeridian (+/-180°)
  const segments: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [rawCoords[0]];
  for (let i = 1; i < rawCoords.length; i += 1) {
    const prev = rawCoords[i - 1];
    const curr = rawCoords[i];
    if (Math.abs(curr[0] - prev[0]) > 180) {
      if (current.length >= 2) segments.push(current);
      current = [curr];
    } else {
      current.push(curr);
    }
  }
  if (current.length >= 2) segments.push(current);
  return segments;
}

export function buildFlightArcsGeoJson(
  arcs: FlightArcInput[] | null | undefined = [],
): FeatureCollection<LineString> {
  const features: Array<Feature<LineString>> = [];
  for (const arc of arcs || []) {
    const segments = interpolateGreatCircleSegments(
      arc.fromLat,
      arc.fromLng,
      arc.toLat,
      arc.toLng,
      48,
    );
    for (const coords of segments) {
      features.push({
        type: 'Feature',
        properties: {
          id: arc.id || '',
          label: arc.label || '',
          color: arc.color || '#0284c7',
          width: arc.isPreview ? 3.2 : 2.6,
          opacity: arc.isPreview ? 0.95 : 0.82,
        },
        geometry: { type: 'LineString', coordinates: coords },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

export function buildVisitedCountriesGeoJson(
  worldFc: FeatureCollection | null | undefined,
  visitedIsoList: Iterable<string> = [],
  plannedIsoList: Iterable<string> = [],
): FeatureCollection {
  if (!Array.isArray(worldFc?.features)) return EMPTY_FC;
  const visitedSet = new Set(
    (Array.isArray(visitedIsoList) ? visitedIsoList : Array.from(visitedIsoList || [])).map((c) =>
      String(c || '').toUpperCase(),
    ),
  );
  const plannedSet = new Set(
    (Array.isArray(plannedIsoList) ? plannedIsoList : Array.from(plannedIsoList || [])).map((c) =>
      String(c || '').toUpperCase(),
    ),
  );
  if (visitedSet.size === 0 && plannedSet.size === 0) return EMPTY_FC;

  const features: Array<Feature<Geometry>> = [];
  for (const feat of worldFc.features) {
    const iso = String(feat?.properties?.iso || '').toUpperCase();
    if (!iso) continue;
    const isVisited = visitedSet.has(iso);
    const isPlanned = !isVisited && plannedSet.has(iso);
    if (!isVisited && !isPlanned) continue;

    features.push({
      type: 'Feature',
      properties: {
        iso,
        name: feat.properties?.name || iso,
        status: isVisited ? 'visited' : 'planned',
        fillColor: isVisited ? '#0d9468' : '#d97706',
        fillOpacity: isVisited ? 0.34 : 0.24,
        lineColor: isVisited ? '#047857' : '#b45309',
      },
      geometry: feat.geometry,
    });
  }
  return { type: 'FeatureCollection', features };
}

/**
 * Lightweight extension hook for future PMTiles offline vector archives (`pmtiles://`).
 * Callers can dynamically import `pmtiles` and register its Protocol handler without
 * bloating the default MapLibre engine chunk.
 */
export function registerOptionalPmtilesProtocol(
  maplibregl: MapLibreProtocolHost | null | undefined,
  handler: AddProtocolAction | null | undefined,
): boolean {
  if (maplibregl && typeof maplibregl.addProtocol === 'function' && typeof handler === 'function') {
    maplibregl.addProtocol('pmtiles', handler);
    return true;
  }
  return false;
}
