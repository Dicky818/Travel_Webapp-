import { getCachedRoute, putCachedRoute } from '../utils/db.js';
import { createTimeoutController } from '../utils/http.js';

const ROAD_ROUTABLE_MODES = new Set(['walk', 'drive', 'taxi', 'bus']);
const OSRM_BASE = 'https://router.project-osrm.org/route/v1';

export function isRoadRoutableMode(mode = 'rail') {
  return ROAD_ROUTABLE_MODES.has(String(mode || '').toLowerCase());
}

function getOsrmProfile(mode = 'walk') {
  return String(mode || '').toLowerCase() === 'walk' ? 'foot' : 'driving';
}

export function buildLegCacheKey(mode, a, b) {
  const profile = getOsrmProfile(mode);
  const lat1 = Number(a?.lat);
  const lng1 = Number(a?.lng);
  const lat2 = Number(b?.lat);
  const lng2 = Number(b?.lng);
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return '';
  }
  return `${profile}|${lat1.toFixed(4)},${lng1.toFixed(4)}|${lat2.toFixed(4)},${lng2.toFixed(4)}`;
}

function sleepWithAbort(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    }
  });
}

export async function fetchRealRoadRoute(mode, a, b, externalSignal = null) {
  if (!isRoadRoutableMode(mode)) return null;
  const key = buildLegCacheKey(mode, a, b);
  if (!key) return null;

  const cached = await getCachedRoute(key);
  if (cached && Array.isArray(cached.points) && cached.points.length >= 2) {
    return cached;
  }

  const profile = getOsrmProfile(mode);
  const aLat = Number(a.lat);
  const aLng = Number(a.lng);
  const bLat = Number(b.lat);
  const bLng = Number(b.lng);
  const url = `${OSRM_BASE}/${profile}/${aLng},${aLat};${bLng},${bLat}?overview=simplified&geometries=geojson`;

  const { signal, cleanup } = createTimeoutController(externalSignal, 6500);
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    const rawCoords = route?.geometry?.coordinates;
    if (!Array.isArray(rawCoords) || rawCoords.length < 2) return null;

    const points = rawCoords
      .map((c) => [Number(c[1]), Number(c[0])])
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    if (points.length < 2) return null;

    const record = {
      key,
      profile,
      points,
      distanceKm: Number((Number(route.distance || 0) / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(Number(route.duration || 0) / 60)),
      source: 'OSRM',
    };
    await putCachedRoute(key, record);
    return record;
  } catch {
    return null;
  } finally {
    cleanup();
  }
}

export async function fetchDayRealRoutes(stops = [], externalSignal = null) {
  const routesMap = {};
  let roadLegCount = 0;
  let fetchedCount = 0;
  let fallbackCount = 0;

  for (let i = 1; i < stops.length; i += 1) {
    if (externalSignal?.aborted) break;
    const a = stops[i - 1];
    const b = stops[i];
    const mode = b?.modeFromPrev || 'rail';
    if (!isRoadRoutableMode(mode)) continue;

    const key = buildLegCacheKey(mode, a, b);
    if (!key) continue;
    roadLegCount += 1;

    const cached = await getCachedRoute(key);
    if (cached && Array.isArray(cached.points) && cached.points.length >= 2) {
      routesMap[key] = cached;
      fetchedCount += 1;
      continue;
    }

    if (fetchedCount + fallbackCount > 0) {
      await sleepWithAbort(250, externalSignal);
      if (externalSignal?.aborted) break;
    }

    const fetched = await fetchRealRoadRoute(mode, a, b, externalSignal);
    if (fetched) {
      routesMap[key] = fetched;
      fetchedCount += 1;
    } else {
      fallbackCount += 1;
    }
  }

  return { routesMap, roadLegCount, fetchedCount, fallbackCount };
}
