import { getCachedRoute, putCachedRoute } from '../utils/db.js';
import { estimateTransitMinutes, haversineKm } from '../utils/geo.js';
import { createTimeoutController } from '../utils/http.js';
import { loadNationwideRailways } from './japanRailService.js';

const ROAD_ROUTABLE_MODES = new Set(['walk', 'drive', 'taxi', 'bus']);
const ALL_ROUTABLE_MODES = new Set(['walk', 'drive', 'taxi', 'bus', 'rail', 'shinkansen']);
const OSRM_BASE = 'https://router.project-osrm.org/route/v1';

export function isRoadRoutableMode(mode = 'rail') {
  return ROAD_ROUTABLE_MODES.has(String(mode || '').toLowerCase());
}

export function isRoutableMode(mode = 'rail') {
  return ALL_ROUTABLE_MODES.has(String(mode || '').toLowerCase());
}

function getRouteProfile(mode = 'rail') {
  const m = String(mode || '').toLowerCase();
  if (m === 'walk') return 'foot';
  if (m === 'rail') return 'rail';
  if (m === 'shinkansen') return 'shinkansen';
  return 'driving';
}

function isPointInJapan(lat, lng) {
  return lat >= 20.0 && lat <= 46.5 && lng >= 122.0 && lng <= 154.5;
}

export function buildLegCacheKey(mode, a, b) {
  const profile = getRouteProfile(mode);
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

function computePolylineKm(points = []) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineKm(points[i - 1], points[i]);
  }
  return total;
}

function matchBestRailCandidate(lines, fromPt, toPt, straightKm, maxSnapKm, padDeg) {
  const minLat = Math.min(fromPt[0], toPt[0]) - padDeg;
  const maxLat = Math.max(fromPt[0], toPt[0]) + padDeg;
  const minLng = Math.min(fromPt[1], toPt[1]) - padDeg;
  const maxLng = Math.max(fromPt[1], toPt[1]) + padDeg;
  const maxAllowedKm = Math.max(straightKm * 3.2, straightKm + 8);

  let best = null;

  for (const ln of lines) {
    const bb = ln.bb;
    if (Array.isArray(bb) && bb.length === 4) {
      const [s, w, n, e] = bb;
      if (maxLat < s - padDeg || minLat > n + padDeg || maxLng < w - padDeg || minLng > e + padDeg) {
        continue;
      }
      if (
        fromPt[0] < s - padDeg ||
        fromPt[0] > n + padDeg ||
        fromPt[1] < w - padDeg ||
        fromPt[1] > e + padDeg ||
        toPt[0] < s - padDeg ||
        toPt[0] > n + padDeg ||
        toPt[1] < w - padDeg ||
        toPt[1] > e + padDeg
      ) {
        continue;
      }
    }

    for (const seg of ln.segments || []) {
      if (!Array.isArray(seg) || seg.length < 2) continue;
      let bestA = { idx: -1, dist: Infinity };
      let bestB = { idx: -1, dist: Infinity };
      for (let i = 0; i < seg.length; i += 1) {
        const pt = seg[i];
        const dA = haversineKm(pt, fromPt);
        if (dA < bestA.dist) bestA = { idx: i, dist: dA };
        const dB = haversineKm(pt, toPt);
        if (dB < bestB.dist) bestB = { idx: i, dist: dB };
      }
      if (bestA.dist > maxSnapKm || bestB.dist > maxSnapKm) continue;
      if (bestA.idx === bestB.idx) continue;

      const sliced =
        bestA.idx < bestB.idx
          ? seg.slice(bestA.idx, bestB.idx + 1)
          : seg.slice(bestB.idx, bestA.idx + 1).reverse();

      const trackKm = computePolylineKm(sliced);
      if (trackKm < 0.05 || trackKm > maxAllowedKm) continue;

      const snapSum = bestA.dist + bestB.dist;
      if (
        !best ||
        snapSum < best.snapSum - 0.15 ||
        (Math.abs(snapSum - best.snapSum) <= 0.15 && trackKm < best.trackKm)
      ) {
        best = {
          line: ln,
          sliced,
          bestADist: bestA.dist,
          bestBDist: bestB.dist,
          snapSum,
          trackKm,
        };
      }
    }
  }

  return best;
}

export async function resolveRailTrackForLeg(mode = 'rail', a, b) {
  const m = String(mode || '').toLowerCase();
  if (m !== 'rail' && m !== 'shinkansen') return null;

  const aLat = Number(a?.lat);
  const aLng = Number(a?.lng);
  const bLat = Number(b?.lat);
  const bLng = Number(b?.lng);
  if (
    !Number.isFinite(aLat) ||
    !Number.isFinite(aLng) ||
    !Number.isFinite(bLat) ||
    !Number.isFinite(bLng)
  ) {
    return null;
  }
  if (!isPointInJapan(aLat, aLng) || !isPointInJapan(bLat, bLng)) {
    return null;
  }

  const fromPt = [aLat, aLng];
  const toPt = [bLat, bLng];
  const straightKm = haversineKm(fromPt, toPt);
  if (straightKm < 0.08 || straightKm > 900) return null;

  let railways;
  try {
    railways = await loadNationwideRailways();
  } catch {
    return null;
  }
  const allLines = railways?.lines;
  if (!Array.isArray(allLines) || allLines.length === 0) return null;

  let match = null;
  if (m === 'shinkansen') {
    const shinkansenLines = allLines.filter((ln) => ln.catGroup === 'shinkansen');
    match = matchBestRailCandidate(shinkansenLines, fromPt, toPt, straightKm, 6.0, 0.09);
    if (!match) {
      match = matchBestRailCandidate(allLines, fromPt, toPt, straightKm, 3.5, 0.08);
    }
  } else {
    match = matchBestRailCandidate(allLines, fromPt, toPt, straightKm, 3.0, 0.06);
  }

  if (!match) return null;

  const points = [...match.sliced];
  if (match.bestADist > 0.04) points.unshift(fromPt);
  if (match.bestBDist > 0.04) points.push(toPt);

  const distanceKm = Number(computePolylineKm(points).toFixed(2));
  const key = buildLegCacheKey(m, a, b);
  return {
    key,
    profile: m,
    points,
    distanceKm,
    durationMin: estimateTransitMinutes(distanceKm, m),
    source: 'OSM-Rail',
    lineName: match.line?.n || '',
  };
}

async function fetchOsrmGeometry(osrmProfile, a, b, externalSignal = null) {
  const aLat = Number(a.lat);
  const aLng = Number(a.lng);
  const bLat = Number(b.lat);
  const bLng = Number(b.lng);
  const url = `${OSRM_BASE}/${osrmProfile}/${aLng},${aLat};${bLng},${bLat}?overview=simplified&geometries=geojson`;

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

    return {
      points,
      distanceKm: Number((Number(route.distance || 0) / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(Number(route.duration || 0) / 60)),
    };
  } catch {
    return null;
  } finally {
    cleanup();
  }
}

export async function fetchRealRoadRoute(mode, a, b, externalSignal = null) {
  if (!isRoadRoutableMode(mode)) return null;
  const key = buildLegCacheKey(mode, a, b);
  if (!key) return null;

  const cached = await getCachedRoute(key);
  if (cached && Array.isArray(cached.points) && cached.points.length >= 2) {
    return cached;
  }

  const profile = getRouteProfile(mode);
  const geom = await fetchOsrmGeometry(profile, a, b, externalSignal);
  if (!geom) return null;

  const record = {
    key,
    profile,
    points: geom.points,
    distanceKm: geom.distanceKm,
    durationMin: geom.durationMin,
    source: 'OSRM',
  };
  await putCachedRoute(key, record);
  return record;
}

export async function fetchRealLegRoute(mode, a, b, externalSignal = null) {
  const m = String(mode || 'rail').toLowerCase();
  if (!isRoutableMode(m)) return null;

  const key = buildLegCacheKey(m, a, b);
  if (!key) return null;

  const cached = await getCachedRoute(key);
  if (cached && Array.isArray(cached.points) && cached.points.length >= 2) {
    return { record: cached, fromNetwork: false };
  }

  if (isRoadRoutableMode(m)) {
    const geom = await fetchOsrmGeometry(getRouteProfile(m), a, b, externalSignal);
    if (!geom) return { record: null, fromNetwork: true };
    const record = {
      key,
      profile: getRouteProfile(m),
      points: geom.points,
      distanceKm: geom.distanceKm,
      durationMin: geom.durationMin,
      source: 'OSRM',
    };
    await putCachedRoute(key, record);
    return { record, fromNetwork: true };
  }

  // Rail / Shinkansen: try local nationwide OSM railway tracks first
  const railRec = await resolveRailTrackForLeg(m, a, b);
  if (railRec && Array.isArray(railRec.points) && railRec.points.length >= 2) {
    await putCachedRoute(key, railRec);
    return { record: railRec, fromNetwork: false };
  }

  // Fallback for multi-transfer urban/overseas transit: OSRM driving geometry
  const geom = await fetchOsrmGeometry('driving', a, b, externalSignal);
  if (!geom) return { record: null, fromNetwork: true };
  const record = {
    key,
    profile: m,
    points: geom.points,
    distanceKm: geom.distanceKm,
    durationMin: estimateTransitMinutes(geom.distanceKm, m),
    source: 'OSRM-Transit',
  };
  await putCachedRoute(key, record);
  return { record, fromNetwork: true };
}

export async function fetchDayRealRoutes(stops = [], externalSignal = null, options = {}) {
  const routesMap = {};
  const existing = options?.existingRoutesMap || {};
  const onLegResolved = typeof options?.onLegResolved === 'function' ? options.onLegResolved : null;
  let totalLegCount = 0;
  let roadLegCount = 0;
  let fetchedCount = 0;
  let fallbackCount = 0;
  let networkCalls = 0;

  for (let i = 1; i < stops.length; i += 1) {
    if (externalSignal?.aborted) break;
    const a = stops[i - 1];
    const b = stops[i];
    const mode = b?.modeFromPrev || 'rail';
    if (!isRoutableMode(mode)) continue;

    const aLat = Number(a?.lat);
    const aLng = Number(a?.lng);
    const bLat = Number(b?.lat);
    const bLng = Number(b?.lng);
    if (
      !Number.isFinite(aLat) ||
      !Number.isFinite(aLng) ||
      !Number.isFinite(bLat) ||
      !Number.isFinite(bLng)
    ) {
      continue;
    }
    const straightKm = haversineKm([aLat, aLng], [bLat, bLng]);
    if (straightKm < 0.05 || straightKm > 900) continue;

    const key = buildLegCacheKey(mode, a, b);
    if (!key) continue;
    totalLegCount += 1;
    if (isRoadRoutableMode(mode)) roadLegCount += 1;

    if (!options?.forceRefresh && existing[key]?.points?.length >= 2) {
      routesMap[key] = existing[key];
      fetchedCount += 1;
      continue;
    }

    const cached = await getCachedRoute(key);
    if (cached && Array.isArray(cached.points) && cached.points.length >= 2) {
      routesMap[key] = cached;
      fetchedCount += 1;
      onLegResolved?.(key, cached);
      continue;
    }

    if (networkCalls > 0) {
      await sleepWithAbort(220, externalSignal);
      if (externalSignal?.aborted) break;
    }

    const res = await fetchRealLegRoute(mode, a, b, externalSignal);
    if (res?.fromNetwork) networkCalls += 1;
    if (res?.record) {
      routesMap[key] = res.record;
      fetchedCount += 1;
      onLegResolved?.(key, res.record);
    } else {
      fallbackCount += 1;
    }
  }

  return { routesMap, totalLegCount, roadLegCount, fetchedCount, fallbackCount };
}
