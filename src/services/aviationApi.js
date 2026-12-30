import { haversineKm } from '../utils/geo.js';
import { createTimeoutController } from '../utils/http.js';

const ROUTE_CACHE_PREFIX = 'gtp_adsb_route_v1_';
const AIRCRAFT_CACHE_PREFIX = 'gtp_adsb_ac_v1_';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const OPENSKY_MIN_INTERVAL_MS = 30 * 1000;
const OPENSKY_COOLDOWN_MS = 90 * 1000;
const MAX_BBOX_SPAN_DEG = 4.5;

const memoryRouteCache = new Map();
const memoryAircraftCache = new Map();
let lastOpenSkyFetchAt = 0;
let lastOpenSkyResult = null;
let openSkyCooldownUntil = 0;

function readStorageCache(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - Number(parsed.cachedAt || 0) > CACHE_TTL_MS) return null;
    return parsed.data || null;
  } catch {
    return null;
  }
}

function writeStorageCache(key, data) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export function estimateFlightDurationMin(distanceKm) {
  const km = Number(distanceKm) || 0;
  if (km <= 0) return 0;
  // Average block time: ~830 km/h cruise + 32 min taxi/climb/approach overhead
  return Math.round((km / 830) * 60 + 32);
}

/**
 * Normalize adsbdb.com /v0/callsign/{callsign} response into clean route object.
 */
export function normalizeAdsbRoute(json) {
  const fr = json?.response?.flightroute;
  if (!fr || typeof fr !== 'object' || !fr.origin || !fr.destination) return null;
  const oLat = Number(fr.origin.latitude);
  const oLng = Number(fr.origin.longitude);
  const dLat = Number(fr.destination.latitude);
  const dLng = Number(fr.destination.longitude);
  const hasCoords = [oLat, oLng, dLat, dLng].every(Number.isFinite);
  const distanceKm = hasCoords ? Math.round(haversineKm([oLat, oLng], [dLat, dLng])) : 0;

  return {
    callsign: String(fr.callsign || fr.callsign_icao || '').toUpperCase(),
    callsignIata: String(fr.callsign_iata || '').toUpperCase(),
    callsignIcao: String(fr.callsign_icao || '').toUpperCase(),
    airline: {
      name: fr.airline?.name || '',
      iata: fr.airline?.iata || '',
      icao: fr.airline?.icao || '',
      country: fr.airline?.country || '',
    },
    origin: {
      iata: String(fr.origin.iata_code || '').toUpperCase(),
      icao: String(fr.origin.icao_code || '').toUpperCase(),
      name: fr.origin.name || '',
      city: fr.origin.municipality || '',
      country: fr.origin.country_iso_name || '',
      lat: oLat,
      lng: oLng,
    },
    destination: {
      iata: String(fr.destination.iata_code || '').toUpperCase(),
      icao: String(fr.destination.icao_code || '').toUpperCase(),
      name: fr.destination.name || '',
      city: fr.destination.municipality || '',
      country: fr.destination.country_iso_name || '',
      lat: dLat,
      lng: dLng,
    },
    distanceKm,
    estDurationMin: estimateFlightDurationMin(distanceKm),
    source: 'adsbdb.com',
  };
}

/**
 * Lookup live flight route by ICAO callsign (e.g. CPA504, ANA860).
 * Keyless & CORS-open via api.adsbdb.com with 24h cache.
 */
export async function lookupFlightRouteByCallsign(rawCallsign, externalSignal = null) {
  const clean = String(rawCallsign || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  if (clean.length < 3) return null;

  if (memoryRouteCache.has(clean)) {
    return { ...memoryRouteCache.get(clean), fromCache: true };
  }
  const stored = readStorageCache(`${ROUTE_CACHE_PREFIX}${clean}`);
  if (stored) {
    memoryRouteCache.set(clean, stored);
    return { ...stored, fromCache: true };
  }

  const { signal, cleanup } = createTimeoutController(externalSignal, 8500);
  try {
    const res = await fetch(
      `https://api.adsbdb.com/v0/callsign/${encodeURIComponent(clean)}`,
      { signal },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const normalized = normalizeAdsbRoute(json);
    if (!normalized) return null;
    memoryRouteCache.set(clean, normalized);
    writeStorageCache(`${ROUTE_CACHE_PREFIX}${clean}`, normalized);
    return { ...normalized, fromCache: false };
  } catch {
    return null;
  } finally {
    cleanup();
  }
}

/**
 * Normalize adsbdb.com /v0/aircraft/{icao24_or_reg} response & enrich with offline specs.
 */
export function normalizeAdsbAircraft(json, airStore = null) {
  const ac = json?.response?.aircraft;
  if (!ac || typeof ac !== 'object') return null;
  const icaoType = String(ac.icao_type || '').toUpperCase();
  const offlineSpec = icaoType ? airStore?.aircraft?.[icaoType] || null : null;
  return {
    modeS: String(ac.mode_s || '').toUpperCase(),
    registration: String(ac.registration || '').toUpperCase(),
    manufacturer: ac.manufacturer || '',
    type: ac.type || offlineSpec?.name || '',
    icaoType,
    owner: ac.registered_owner || '',
    ownerCountry: ac.registered_owner_country_iso_name || '',
    photoUrl: ac.url_photo || '',
    photoThumbUrl: ac.url_photo_thumbnail || '',
    photoCredit: '',
    specs: offlineSpec
      ? {
          name: offlineSpec.name || '',
          body: offlineSpec.body || '',
          seats: offlineSpec.seats || '',
          rangeKm: offlineSpec.rangeKm || 0,
          cruiseKmh: offlineSpec.cruiseKmh || 0,
          layout: offlineSpec.layout || '',
        }
      : null,
    source: 'adsbdb.com',
  };
}

/**
 * Lookup live aircraft model, registration, airline owner & thumbnail via adsbdb.com
 * (accepts either 6-char hex Mode-S ICAO24 like "780A0A" or tail registration like "B-LRA").
 */
export async function lookupAircraftByIcao24OrReg(rawId, airStore = null, externalSignal = null) {
  const clean = String(rawId || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
  if (clean.length < 3) return null;

  if (memoryAircraftCache.has(clean)) {
    const cached = memoryAircraftCache.get(clean);
    return { ...cached, fromCache: true };
  }
  const stored = readStorageCache(`${AIRCRAFT_CACHE_PREFIX}${clean}`);
  if (stored) {
    memoryAircraftCache.set(clean, stored);
    return { ...stored, fromCache: true };
  }

  const { signal, cleanup } = createTimeoutController(externalSignal, 8500);
  try {
    const res = await fetch(
      `https://api.adsbdb.com/v0/aircraft/${encodeURIComponent(clean)}`,
      { signal },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const normalized = normalizeAdsbAircraft(json, airStore);
    if (!normalized) return null;

    memoryAircraftCache.set(clean, normalized);
    writeStorageCache(`${AIRCRAFT_CACHE_PREFIX}${clean}`, normalized);
    return { ...normalized, fromCache: false };
  } catch {
    return null;
  } finally {
    cleanup();
  }
}

/**
 * Search offline commercial aircraft encyclopedia (232 ICAO aircraft types).
 */
export function searchAircraftEncyclopedia(query, airStore, limit = 12) {
  const catalog = airStore?.aircraft || {};
  const entries = Object.entries(catalog);
  const raw = String(query || '').trim().toLowerCase();

  const items = entries
    .map(([icao, meta]) => ({
      icao,
      name: meta?.name || icao,
      body: meta?.body || '',
      seats: meta?.seats || '',
      rangeKm: Number(meta?.rangeKm) || 0,
      cruiseKmh: Number(meta?.cruiseKmh) || 0,
      layout: meta?.layout || '',
      hasFullSpecs: Boolean(meta?.body && meta?.seats),
    }))
    .filter((item) => {
      if (!raw) return item.hasFullSpecs;
      return `${item.icao} ${item.name} ${item.body}`.toLowerCase().includes(raw);
    })
    .sort((a, b) => {
      const aExact = a.icao.toLowerCase() === raw ? 1 : 0;
      const bExact = b.icao.toLowerCase() === raw ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      if (a.hasFullSpecs !== b.hasFullSpecs) return a.hasFullSpecs ? -1 : 1;
      return b.rangeKm - a.rangeKm || a.icao.localeCompare(b.icao);
    });

  return items.slice(0, limit);
}

/**
 * Clamp bbox around center so OpenSky anonymous queries remain lightweight (<= 4.5° x 4.5°).
 */
export function clampRadarBounds(bounds) {
  const south = Number(bounds?.south);
  const north = Number(bounds?.north);
  const west = Number(bounds?.west);
  const east = Number(bounds?.east);
  if (![south, north, west, east].every(Number.isFinite)) return null;

  const centerLat = (south + north) / 2;
  const centerLng = (west + east) / 2;
  const halfLat = Math.min(Math.abs(north - south) / 2, MAX_BBOX_SPAN_DEG / 2);
  const halfLng = Math.min(Math.abs(east - west) / 2, MAX_BBOX_SPAN_DEG / 2);
  const clamped =
    Math.abs(north - south) > MAX_BBOX_SPAN_DEG || Math.abs(east - west) > MAX_BBOX_SPAN_DEG;

  return {
    lamin: Math.max(-85, Number((centerLat - halfLat).toFixed(3))),
    lamax: Math.min(85, Number((centerLat + halfLat).toFixed(3))),
    lomin: Math.max(-180, Number((centerLng - halfLng).toFixed(3))),
    lomax: Math.min(180, Number((centerLng + halfLng).toFixed(3))),
    centerLat,
    centerLng,
    clamped,
  };
}

/**
 * Parse OpenSky /api/states/all rows into normalized live aircraft objects.
 */
export function parseOpenSkyStates(states = [], centerLat = 0, centerLng = 0, maxCount = 60) {
  if (!Array.isArray(states)) return [];
  const parsed = [];
  for (const s of states) {
    if (!Array.isArray(s) || s.length < 12) continue;
    const lng = Number(s[5]);
    const lat = Number(s[6]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const onGround = Boolean(s[8]);
    const altM = Number.isFinite(Number(s[13]))
      ? Number(s[13])
      : Number.isFinite(Number(s[7]))
        ? Number(s[7])
        : 0;
    const speedMs = Number(s[9]) || 0;
    const headingDeg = Number.isFinite(Number(s[10])) ? Math.round(Number(s[10])) : 0;
    const vrMs = Number(s[11]) || 0;
    const vrFpm = Math.round(vrMs * 196.85);
    const phase = onGround
      ? 'ground'
      : vrFpm > 300
        ? 'climbing'
        : vrFpm < -300
          ? 'descending'
          : 'cruising';

    parsed.push({
      icao24: String(s[0] || '').trim().toUpperCase(),
      callsign: String(s[1] || '').trim().toUpperCase(),
      originCountry: String(s[2] || '').trim(),
      lat,
      lng,
      onGround,
      altitudeM: Math.max(0, Math.round(altM)),
      altitudeFt: Math.max(0, Math.round(altM * 3.28084)),
      speedKmh: Math.round(speedMs * 3.6),
      speedKt: Math.round(speedMs * 1.94384),
      headingDeg,
      verticalRateFpm: vrFpm,
      phase,
      distFromCenterKm: haversineKm([centerLat, centerLng], [lat, lng]),
    });
  }

  // Prioritize airborne aircraft closest to viewport center
  parsed.sort((a, b) => {
    if (a.onGround !== b.onGround) return a.onGround ? 1 : -1;
    return a.distFromCenterKm - b.distFromCenterKm;
  });

  return parsed.slice(0, maxCount);
}

/**
 * Keyless CORS OpenSky Network ADS-B radar fetch with strict 30s throttle & HTTP 429 cooldown.
 * Default layer is OFF; never throws uncaught errors.
 */
export async function fetchLiveAdsbAircraftInBounds(
  bounds,
  { force = false, externalSignal = null } = {},
) {
  const box = clampRadarBounds(bounds);
  if (!box) {
    return { ok: false, aircraft: [], count: 0, rateLimited: false, error: 'Invalid bounds', source: 'OpenSky Network' };
  }

  const now = Date.now();
  if (now < openSkyCooldownUntil) {
    const retryAfterSec = Math.ceil((openSkyCooldownUntil - now) / 1000);
    return {
      ok: false,
      aircraft: lastOpenSkyResult?.aircraft || [],
      count: lastOpenSkyResult?.aircraft?.length || 0,
      rateLimited: true,
      retryAfterSec,
      clamped: box.clamped,
      source: 'OpenSky Network',
    };
  }

  if (!force && lastOpenSkyResult && now - lastOpenSkyFetchAt < OPENSKY_MIN_INTERVAL_MS) {
    return { ...lastOpenSkyResult, fromCache: true };
  }

  const { signal, cleanup } = createTimeoutController(externalSignal, 10000);
  try {
    const url =
      `https://opensky-network.org/api/states/all?lamin=${box.lamin}&lomin=${box.lomin}` +
      `&lamax=${box.lamax}&lomax=${box.lomax}`;
    const res = await fetch(url, { signal });
    if (res.status === 429) {
      openSkyCooldownUntil = Date.now() + OPENSKY_COOLDOWN_MS;
      return {
        ok: false,
        aircraft: lastOpenSkyResult?.aircraft || [],
        count: lastOpenSkyResult?.aircraft?.length || 0,
        rateLimited: true,
        retryAfterSec: Math.round(OPENSKY_COOLDOWN_MS / 1000),
        clamped: box.clamped,
        source: 'OpenSky Network',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        aircraft: lastOpenSkyResult?.aircraft || [],
        count: lastOpenSkyResult?.aircraft?.length || 0,
        rateLimited: false,
        error: `HTTP ${res.status}`,
        clamped: box.clamped,
        source: 'OpenSky Network',
      };
    }

    const json = await res.json();
    const aircraft = parseOpenSkyStates(json?.states || [], box.centerLat, box.centerLng, 60);
    const result = {
      ok: true,
      aircraft,
      count: aircraft.length,
      rateLimited: false,
      clamped: box.clamped,
      fetchedAt: new Date().toISOString(),
      source: 'OpenSky Network',
      fromCache: false,
    };
    lastOpenSkyFetchAt = Date.now();
    lastOpenSkyResult = result;
    return result;
  } catch (err) {
    return {
      ok: false,
      aircraft: lastOpenSkyResult?.aircraft || [],
      count: lastOpenSkyResult?.aircraft?.length || 0,
      rateLimited: false,
      error: err?.name === 'AbortError' ? 'Timeout' : 'Network unavailable',
      clamped: box.clamped,
      source: 'OpenSky Network',
    };
  } finally {
    cleanup();
  }
}
