import type * as maplibregl from 'maplibre-gl';
import type { OsmPoiCategory } from '../../services/osmPoiApi';

export type MapLibreNamespace = typeof maplibregl;

let maplibrePromise: Promise<MapLibreNamespace> | null = null;

export function loadMapLibre(): Promise<MapLibreNamespace> {
  if (!maplibrePromise) {
    maplibrePromise = Promise.all([
      import('maplibre-gl'),
      import('maplibre-gl/dist/maplibre-gl.css'),
      import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
    ]).then(([mod, , workerMod]) => {
      const ml = ((mod as { default?: MapLibreNamespace }).default || mod) as MapLibreNamespace;
      if (typeof ml.setWorkerUrl === 'function' && workerMod?.default) {
        ml.setWorkerUrl(workerMod.default);
      }
      return ml;
    });
  }
  return maplibrePromise;
}

type SuperclusterCtor = typeof import('supercluster').default;

let superclusterPromise: Promise<SuperclusterCtor | null> | null = null;

export function loadSupercluster(): Promise<SuperclusterCtor | null> {
  if (!superclusterPromise) {
    superclusterPromise = import('supercluster')
      .then((mod) => (mod.default || mod) as SuperclusterCtor)
      .catch(() => null);
  }
  return superclusterPromise;
}

export function isWebglSupported(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

export const OSM_CLUSTER_COLORS: Record<OsmPoiCategory, string> = {
  konbini: '#ea580c',
  drugstore: '#dc2626',
  supermarket: '#16a34a',
  toilet: '#0284c7',
  locker: '#4f46e5',
  mall: '#9333ea',
  attraction: '#0d9488',
  shrine: '#b91c1c',
  restaurant: '#ea580c',
  cafe: '#b45309',
  station: '#0b5cab',
  parking: '#2563eb',
};

export const OSM_Z_INDEX: Record<OsmPoiCategory, number> = {
  toilet: 10,
  parking: 10,
  locker: 11,
  cafe: 12,
  restaurant: 13,
  supermarket: 13,
  drugstore: 14,
  mall: 15,
  shrine: 15,
  konbini: 16,
  attraction: 17,
  station: 18,
};

export const OSM_CATEGORIES: readonly OsmPoiCategory[] = [
  'konbini',
  'drugstore',
  'supermarket',
  'toilet',
  'locker',
  'mall',
  'attraction',
  'shrine',
  'restaurant',
  'cafe',
  'station',
  'parking',
] as const;

export type OsmSwatchShape =
  | 'square'
  | 'circle-cross'
  | 'rounded'
  | 'diamond'
  | 'circle'
  | 'teardrop'
  | 'capsule'
  | 'parking';

export interface OsmLayerItemMeta {
  id: OsmPoiCategory;
  key: string;
  shape: OsmSwatchShape;
  color: string;
  extra?: string;
}

export interface OsmLayerGroupMeta {
  id: string;
  labelKey: string;
  items: readonly OsmLayerItemMeta[];
}

export const OSM_LAYER_GROUPS: readonly OsmLayerGroupMeta[] = [
  {
    id: 'daily',
    labelKey: 'map.facilityGroupDaily',
    items: [
      { id: 'konbini', key: 'map.overlayKonbini', shape: 'square', color: '#ea580c', extra: '7-11 / FM / L' },
      { id: 'drugstore', key: 'map.overlayDrugstore', shape: 'circle-cross', color: '#dc2626' },
      { id: 'supermarket', key: 'map.overlaySupermarket', shape: 'rounded', color: '#16a34a' },
      { id: 'toilet', key: 'map.overlayToilet', shape: 'diamond', color: '#0284c7' },
      { id: 'locker', key: 'map.overlayLocker', shape: 'rounded', color: '#4f46e5' },
    ],
  },
  {
    id: 'sight',
    labelKey: 'map.facilityGroupSight',
    items: [
      { id: 'mall', key: 'map.overlayMall', shape: 'rounded', color: '#9333ea' },
      { id: 'attraction', key: 'map.overlayAttraction', shape: 'circle', color: '#0d9488' },
      { id: 'shrine', key: 'map.overlayShrine', shape: 'circle', color: '#b91c1c' },
    ],
  },
  {
    id: 'foodTransit',
    labelKey: 'map.facilityGroupFoodTransit',
    items: [
      { id: 'restaurant', key: 'map.overlayRestaurant', shape: 'circle', color: '#ea580c' },
      { id: 'cafe', key: 'map.overlayCafe', shape: 'teardrop', color: '#b45309' },
      { id: 'station', key: 'map.overlayStation', shape: 'capsule', color: '#0b5cab' },
      { id: 'parking', key: 'map.overlayParking', shape: 'parking', color: '#2563eb' },
    ],
  },
];

export function createOsmCategoryMap<T>(
  initialVal: T | ((cat: OsmPoiCategory) => T),
): Record<OsmPoiCategory, T> {
  const result = {} as Record<OsmPoiCategory, T>;
  for (const cat of OSM_CATEGORIES) {
    result[cat] =
      typeof initialVal === 'function'
        ? (initialVal as (c: OsmPoiCategory) => T)(cat)
        : initialVal;
  }
  return result;
}

export function extractAirportIata(raw: unknown): string {
  const m = String(raw || '')
    .toUpperCase()
    .match(/\b([A-Z]{3})\b/);
  return m ? m[1] : '';
}

export const VECTOR_SOURCE_IDS = [
  'jp-visited-countries',
  'jp-nationwide-rail-solid',
  'jp-nationwide-rail-shinkansen',
  'jp-imported-tracks',
  'jp-flight-arcs',
  'jp-itinerary-routes-solid',
  'jp-itinerary-routes-dashed',
  'jp-rail-highlight',
  'jp-measure-line',
  'jp-measure-points',
  'jp-user-location',
] as const;

export type VectorSourceId = (typeof VECTOR_SOURCE_IDS)[number];
