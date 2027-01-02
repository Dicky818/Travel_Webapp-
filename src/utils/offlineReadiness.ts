import { loadAirlinesAndAircraft, loadGlobalAirports } from '../services/airportService';
import {
  getCultureGuideForCountry,
  isTier1CultureCountry,
  loadEmbassiesDataset,
  loadEmergencyDataset,
} from '../services/destinationGuideService';
import { fetchLiveFxFromHkd, readCachedFx } from '../services/fxApi';
import { loadNationwideRailways } from '../services/japanRailService';
import { buildLegCacheKey, fetchDayRealRoutes, isRoutableMode } from '../services/routingApi';
import { fetchJapanWeather } from '../services/weatherApi';
import type { Trip } from '../types/travel';
import { getAllCachedRoutes, getMediaStorageStats, listVaultDocs } from './db';

export type OfflineCheckStatus = 'ready' | 'partial' | 'missing';

export interface OfflineCheckItem {
  id: 'guide' | 'transport' | 'fxWeather' | 'routes' | 'mediaTiles';
  status: OfflineCheckStatus;
  detail: string;
}

export interface OfflineReadinessReport {
  checkedAt: string;
  score: number;
  online: boolean;
  swControlled: boolean;
  storageUsageMb: number | null;
  storageQuotaMb: number | null;
  cachedTileCount: number;
  totalRoutableLegs: number;
  cachedRoutableLegs: number;
  boardingPassCount: number;
  vaultDocCount: number;
  mediaCount: number;
  items: OfflineCheckItem[];
}

async function countCacheEntries(cacheName: string): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

async function hasCacheMatching(cacheName: string, pattern: RegExp): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    return keys.some((req) => pattern.test(req.url));
  } catch {
    return false;
  }
}

export function countTripRoutableLegs(
  trip: Trip | null | undefined,
  cachedRouteKeys: Set<string>,
): { total: number; cached: number } {
  let total = 0;
  let cached = 0;
  for (const day of trip?.days || []) {
    const stops = day.stops || [];
    for (let i = 1; i < stops.length; i += 1) {
      const a = stops[i - 1];
      const b = stops[i];
      const mode = b.modeFromPrev || 'rail';
      if (!isRoutableMode(mode)) continue;
      if (
        !Number.isFinite(Number(a.lat)) ||
        !Number.isFinite(Number(a.lng)) ||
        !Number.isFinite(Number(b.lat)) ||
        !Number.isFinite(Number(b.lng))
      ) {
        continue;
      }
      total += 1;
      const key = buildLegCacheKey(mode, { lat: Number(a.lat), lng: Number(a.lng) }, { lat: Number(b.lat), lng: Number(b.lng) });
      if (cachedRouteKeys.has(key)) {
        cached += 1;
      }
    }
  }
  return { total, cached };
}

export async function inspectOfflineReadiness(
  trip: Trip | null | undefined,
  options?: { weatherReady?: boolean; preloadedGuides?: boolean; preloadedTransport?: boolean },
): Promise<OfflineReadinessReport> {
  const countryCode = String(trip?.country || 'JP').toUpperCase();
  const isJapan = countryCode === 'JP';

  const [cachedRoutes, mediaStats, vaultDocs, cachedTileCount, hasGlobalGuideCache, hasAirportsCache, hasRailCache] =
    await Promise.all([
      getAllCachedRoutes().catch(() => ({})),
      getMediaStorageStats().catch(() => ({ count: 0, totalBytes: 0 })),
      listVaultDocs().catch(() => []),
      countCacheEntries('jp-basemap-tiles-v1'),
      hasCacheMatching('global-travel-data-v1', /global-emergency|culture-/i),
      hasCacheMatching('global-travel-data-v1', /global-airports/i),
      isJapan ? hasCacheMatching('jp-nationwide-data-v1', /jp-all-railways/i) : Promise.resolve(true),
    ]);

  let storageUsageMb: number | null = null;
  let storageQuotaMb: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') storageUsageMb = Number((est.usage / (1024 * 1024)).toFixed(1));
      if (typeof est.quota === 'number') storageQuotaMb = Number((est.quota / (1024 * 1024)).toFixed(0));
    } catch {
      // Ignore estimate errors
    }
  }

  const routeKeySet = new Set(Object.keys(cachedRoutes));
  const { total: totalRoutableLegs, cached: cachedRoutableLegs } = countTripRoutableLegs(trip, routeKeySet);

  const fxCached = readCachedFx();
  const fxOk = Boolean(fxCached && fxCached.rates);
  const weatherOk = Boolean(options?.weatherReady);
  const guideReady = Boolean(options?.preloadedGuides || hasGlobalGuideCache);
  const transportReady = Boolean(options?.preloadedTransport || (hasAirportsCache && hasRailCache));

  const boardingPassCount = (trip?.flights || []).filter((f) => Boolean(f.boardingPassMediaId)).length;
  const vaultDocCount = vaultDocs.length;

  const guideStatus: OfflineCheckStatus = guideReady ? 'ready' : isTier1CultureCountry(countryCode) ? 'partial' : 'missing';
  const transportStatus: OfflineCheckStatus = transportReady ? 'ready' : hasAirportsCache ? 'partial' : 'missing';
  const fxWeatherStatus: OfflineCheckStatus = fxOk && weatherOk ? 'ready' : fxOk || weatherOk ? 'partial' : 'missing';
  const routesStatus: OfflineCheckStatus =
    totalRoutableLegs === 0 || cachedRoutableLegs >= totalRoutableLegs
      ? 'ready'
      : cachedRoutableLegs > 0
        ? 'partial'
        : 'missing';
  const mediaTilesStatus: OfflineCheckStatus =
    cachedTileCount > 0 || mediaStats.count > 0 || boardingPassCount > 0 || vaultDocCount > 0 ? 'ready' : 'partial';

  const items: OfflineCheckItem[] = [
    {
      id: 'guide',
      status: guideStatus,
      detail: `${countryCode}${isTier1CultureCountry(countryCode) ? ' · Tier-1' : ' · SOS 203'}`,
    },
    {
      id: 'transport',
      status: transportStatus,
      detail: isJapan ? 'Airports (5,341) + JP Rail' : 'Global Airports (5,341)',
    },
    {
      id: 'fxWeather',
      status: fxWeatherStatus,
      detail: fxOk ? `FX ${fxCached?.date || 'cached'}` : 'FX fallback',
    },
    {
      id: 'routes',
      status: routesStatus,
      detail: `${cachedRoutableLegs} / ${totalRoutableLegs}`,
    },
    {
      id: 'mediaTiles',
      status: mediaTilesStatus,
      detail: `${vaultDocCount} vault · ${boardingPassCount} BP · ${mediaStats.count} media · ${cachedTileCount} tiles`,
    },
  ];

  const weightScore = (st: OfflineCheckStatus): number => (st === 'ready' ? 20 : st === 'partial' ? 11 : 0);
  const score = Math.min(100, items.reduce((sum, item) => sum + weightScore(item.status), 0));

  return {
    checkedAt: new Date().toISOString(),
    score,
    online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    swControlled:
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller),
    storageUsageMb,
    storageQuotaMb,
    cachedTileCount,
    totalRoutableLegs,
    cachedRoutableLegs,
    boardingPassCount,
    vaultDocCount,
    mediaCount: mediaStats.count,
    items,
  };
}

/**
 * Compliant 1-click offline preloader:
 * Pre-warms local bundled chunks (emergency, culture, airports, JP rail), FX/weather,
 * and politely fetches missing OSRM real routes for the active trip into IndexedDB.
 * NEVER scrapes or bulk-downloads OSM map tiles.
 */
export async function preloadCompliantOfflinePack(
  trip: Trip | null | undefined,
  onProgress?: (step: string) => void,
): Promise<{
  preloadedGuides: boolean;
  preloadedTransport: boolean;
  weatherReady: boolean;
  routesFetched: number;
}> {
  const countryCode = String(trip?.country || 'JP').toUpperCase();
  const isJapan = countryCode === 'JP';

  let preloadedGuides = false;
  let preloadedTransport = false;
  let weatherReady = false;
  let routesFetched = 0;

  // 1) Emergency, Embassies & Tier-1 Culture pack
  onProgress?.('guide');
  try {
    await Promise.all([
      loadEmergencyDataset(),
      loadEmbassiesDataset(),
      getCultureGuideForCountry(countryCode),
    ]);
    preloadedGuides = true;
  } catch {
    // Non-fatal
  }

  // 2) Global Airports, Airlines & JP Rail (if JP trip)
  onProgress?.('transport');
  try {
    const tasks: Promise<unknown>[] = [loadGlobalAirports(), loadAirlinesAndAircraft()];
    if (isJapan) tasks.push(loadNationwideRailways());
    await Promise.all(tasks);
    preloadedTransport = true;
  } catch {
    // Non-fatal
  }

  // 3) FX + City Weather
  onProgress?.('fxWeather');
  try {
    await fetchLiveFxFromHkd(false);
    const firstStop = trip?.days?.[0]?.stops?.find(
      (s) => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)),
    );
    if (firstStop) {
      const w = await fetchJapanWeather(
        Number(firstStop.lat),
        Number(firstStop.lng),
        trip?.region || trip?.country || 'Tokyo',
      );
      weatherReady = Boolean(w);
    }
  } catch {
    // Non-fatal
  }

  // 4) Active trip missing OSRM / rail routes (polite sequential per day)
  onProgress?.('routes');
  for (const day of trip?.days || []) {
    try {
      const res = await fetchDayRealRoutes(day.stops || []);
      routesFetched += res.fetchedCount || 0;
    } catch {
      // Ignore per-day failures
    }
  }

  return {
    preloadedGuides,
    preloadedTransport,
    weatherReady,
    routesFetched,
  };
}
