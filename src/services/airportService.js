import { haversineKm } from '../utils/geo.js';
import { createTimeoutController } from '../utils/http.js';

let airportStoreCache = null;
let airlinesStoreCache = null;
const weatherCache = new Map();
const WEATHER_TTL_MS = 15 * 60 * 1000;

export function unpackAirportsDataset(raw) {
  const aliases = raw?.aliases || {};
  const tuples = Array.isArray(raw?.airports) ? raw.airports : [];
  const byIata = new Map();
  const byIcao = new Map();

  const list = tuples.map((row) => {
    const iata = row[0] || '';
    const icao = row[1] || '';
    const name = row[2] || '';
    const city = row[3] || '';
    const country = row[4] || '';
    const lat = Number(row[5]);
    const lng = Number(row[6]);
    const elevFt = Number(row[7]) || 0;
    const size = row[8] || 'M';
    const rwyCount = Number(row[9]) || 0;
    const maxRwyM = Number(row[10]) || 0;
    const homeUrl = row[11] || '';
    const wikiUrl = row[12] || '';
    const alias = aliases[iata] || '';
    const item = {
      iata,
      icao,
      name,
      city,
      country,
      lat,
      lng,
      elevFt,
      size,
      rwyCount,
      maxRwyM,
      homeUrl,
      wikiUrl,
      alias,
      searchBlob: `${iata} ${icao} ${name} ${city} ${country} ${alias}`.toLowerCase(),
    };
    if (iata) byIata.set(iata, item);
    if (icao) byIcao.set(icao, item);
    return item;
  });

  return {
    generatedAt: raw?.generatedAt || '',
    attribution: raw?.attribution || 'OurAirports (Public Domain / CC0)',
    list,
    byIata,
    byIcao,
  };
}

export async function loadGlobalAirports() {
  if (airportStoreCache) return airportStoreCache;
  const mod = await import('../data/global/global-airports.json');
  airportStoreCache = unpackAirportsDataset(mod.default || mod);
  return airportStoreCache;
}

export async function loadAirlinesAndAircraft() {
  if (airlinesStoreCache) return airlinesStoreCache;
  const mod = await import('../data/global/global-aircraft-airlines.json');
  airlinesStoreCache = mod.default || mod;
  return airlinesStoreCache;
}

export function getAirportByCode(code, store) {
  if (!store) return null;
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return null;
  return store.byIata.get(clean) || store.byIcao.get(clean) || null;
}

const SIZE_BONUS = { L: 90, M: 40, S: 0 };

export function searchAirports(query, store, limit = 18) {
  if (!store?.list?.length) return [];
  const raw = String(query || '').trim();
  if (!raw) return [];
  const upper = raw.toUpperCase();
  const tokens = raw.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const scored = [];
  for (const ap of store.list) {
    let score = 0;
    if (ap.iata === upper) {
      score = 1000;
    } else if (ap.icao === upper) {
      score = 950;
    } else if (tokens.length === 1 && ap.iata.startsWith(upper)) {
      score = 720;
    } else if (tokens.length === 1 && ap.icao.startsWith(upper)) {
      score = 680;
    } else {
      let allMatch = true;
      for (const tok of tokens) {
        if (!ap.searchBlob.includes(tok)) {
          allMatch = false;
          break;
        }
      }
      if (!allMatch) continue;
      score = 300;
      if (ap.alias && ap.alias.toLowerCase().includes(tokens[0])) score += 160;
      if (ap.city.toLowerCase().startsWith(tokens[0])) score += 120;
      if (ap.name.toLowerCase().includes(tokens[0])) score += 60;
    }
    score += SIZE_BONUS[ap.size] || 0;
    if (ap.maxRwyM >= 3000) score += 20;
    scored.push({ ap, score });
  }

  scored.sort((a, b) => b.score - a.score || b.ap.maxRwyM - a.ap.maxRwyM || a.ap.iata.localeCompare(b.ap.iata));
  return scored.slice(0, limit).map((x) => x.ap);
}

function lowerBoundLat(sortedList, minLat) {
  let lo = 0;
  let hi = sortedList.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sortedList[mid].lat < minLat) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Fast O(log N + K) latitude binary search for MapLibre Global Airports layer.
 * Zoom-gated by airport tier to keep the canvas clutter-free at global/continental zoom.
 */
export function queryAirportsInBounds(bounds, store, { zoom = 8, maxResults = 120 } = {}) {
  if (!store?.list?.length || !bounds) return [];
  const south = Number(bounds.south);
  const north = Number(bounds.north);
  const west = Number(bounds.west);
  const east = Number(bounds.east);
  if (![south, north, west, east].every(Number.isFinite)) return [];

  const allowMedium = zoom >= 6.5;
  const allowSmall = zoom >= 9.5;
  const list = store.list;
  const startIdx = lowerBoundLat(list, south);
  const hits = [];

  for (let i = startIdx; i < list.length; i += 1) {
    const ap = list[i];
    if (ap.lat > north) break;
    if (ap.size === 'M' && !allowMedium) continue;
    if (ap.size === 'S' && !allowSmall) continue;
    const inLon =
      west <= east
        ? ap.lng >= west && ap.lng <= east
        : ap.lng >= west || ap.lng <= east;
    if (!inLon) continue;
    hits.push(ap);
  }

  hits.sort(
    (a, b) =>
      (SIZE_BONUS[b.size] || 0) - (SIZE_BONUS[a.size] || 0) ||
      b.maxRwyM - a.maxRwyM ||
      a.iata.localeCompare(b.iata),
  );
  return hits.slice(0, maxResults);
}

export function findNearestAirports(lat, lng, store, { limit = 5, preferMajor = true } = {}) {
  if (!store?.list?.length || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return [];
  }
  const latNum = Number(lat);
  const lngNum = Number(lng);
  const latSpan = 3.2; // ~355 km quick pre-window
  const startIdx = lowerBoundLat(store.list, latNum - latSpan);
  const largeHits = [];
  const otherHits = [];

  for (let i = startIdx; i < store.list.length; i += 1) {
    const ap = store.list[i];
    if (ap.lat > latNum + latSpan) break;
    if (preferMajor && ap.size === 'S') continue;
    const dist = haversineKm([latNum, lngNum], [ap.lat, ap.lng]);
    const rec = { ...ap, distanceKm: Number(dist.toFixed(1)) };
    if (ap.size === 'L') largeHits.push(rec);
    else otherHits.push(rec);
  }

  largeHits.sort((a, b) => a.distanceKm - b.distanceKm);
  otherHits.sort((a, b) => a.distanceKm - b.distanceKm);
  const combined = preferMajor ? [...largeHits, ...otherHits] : [...largeHits, ...otherHits].sort((a, b) => a.distanceKm - b.distanceKm);
  if (combined.length === 0 && preferMajor) {
    return findNearestAirports(latNum, lngNum, store, { limit, preferMajor: false });
  }
  return combined.slice(0, limit);
}

export function decodeFlightCode(rawFlightNo, airStore) {
  const clean = String(rawFlightNo || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  if (!clean) return null;

  const airlines = airStore?.airlines || {};
  let carrierIata = '';
  let flightDigits = '';
  let airlineMeta = null;

  // Match standard 2-char IATA carrier + digits (e.g. CX504, U28123, 3K691)
  const match2 = clean.match(/^([A-Z0-9]{2})(\d{1,5}[A-Z]?)$/);
  if (match2 && airlines[match2[1]]) {
    carrierIata = match2[1];
    flightDigits = match2[2];
    airlineMeta = airlines[carrierIata];
  } else if (clean.length >= 4 && /^[A-Z]{2}\d/.test(clean)) {
    carrierIata = clean.slice(0, 2);
    flightDigits = clean.slice(2);
    airlineMeta = airlines[carrierIata] || null;
  }

  const carrierIcao = airlineMeta?.icao || '';
  const icaoCallsign = carrierIcao && flightDigits ? `${carrierIcao}${flightDigits}` : clean;

  return {
    raw: clean,
    iataFlight: clean,
    carrierIata,
    carrierIcao,
    flightDigits,
    icaoCallsign,
    airlineName: airlineMeta?.name || '',
    airlineZh: airlineMeta?.zh || '',
    statusUrl: airlineMeta?.statusUrl || '',
    fr24Url: `https://www.flightradar24.com/data/flights/${encodeURIComponent(clean.toLowerCase())}`,
    faUrl: `https://www.flightaware.com/live/flight/${encodeURIComponent(icaoCallsign)}`,
    googleUrl: `https://www.google.com/search?q=${encodeURIComponent(`${clean} flight status`)}`,
  };
}

export function buildAirportBoardLinks(airport) {
  if (!airport) return null;
  const iata = String(airport.iata || '').trim().toUpperCase();
  const icao = String(airport.icao || '').trim().toUpperCase();
  const code = iata || icao;
  if (!code) return null;
  return {
    fr24: iata
      ? `https://www.flightradar24.com/data/airports/${encodeURIComponent(iata.toLowerCase())}`
      : `https://www.flightradar24.com/data/airports`,
    fa: `https://www.flightaware.com/live/airport/${encodeURIComponent(icao || iata)}`,
    miseryMap: 'https://www.flightaware.com/live/cancelled/',
    homeUrl: airport.homeUrl || '',
    wikiUrl: airport.wikiUrl || '',
  };
}

/**
 * Physics-based operational weather risk assessment from Open-Meteo current observations.
 * Transparent heuristic — never fabricates flight delay/cancellation counts.
 */
export function evaluateAviationWeatherRisk({
  weatherCode = 0,
  windSpeedKmh = 0,
  windGustsKmh = 0,
  visibilityM = 10000,
  precipitationMm = 0,
  snowfallCm = 0,
} = {}) {
  const code = Number(weatherCode) || 0;
  const wind = Number(windSpeedKmh) || 0;
  const gusts = Number(windGustsKmh) || 0;
  const vis = Number.isFinite(Number(visibilityM)) ? Number(visibilityM) : 10000;
  const precip = Number(precipitationMm) || 0;
  const snow = Number(snowfallCm) || 0;

  const highReasons = [];
  const modReasons = [];

  if (code >= 95) highReasons.push('thunderstorm');
  if ([66, 67, 75, 86].includes(code) || snow >= 2) highReasons.push('heavySnowOrIce');
  if (gusts >= 65 || wind >= 48) highReasons.push('severeWind');
  if (vis < 1500) highReasons.push('veryLowVisibility');

  if (highReasons.length > 0) {
    return { level: 'high', reasons: highReasons };
  }

  if (gusts >= 42 || wind >= 32) modReasons.push('strongWind');
  if (vis < 5000 || [45, 48].includes(code)) modReasons.push('lowVisibility');
  if ([65, 73, 82, 85].includes(code) || precip >= 4 || snow > 0) modReasons.push('precipOrSnow');

  if (modReasons.length > 0) {
    return { level: 'moderate', reasons: modReasons };
  }

  return { level: 'low', reasons: [] };
}

export function windDegreesToCompass(deg) {
  const d = Number(deg);
  if (!Number.isFinite(d)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((d % 360) + 360) % 360) / 45) % 8];
}

export async function fetchAirportWeatherRisk(airport, forceRefresh = false, externalSignal = null) {
  if (!airport || !Number.isFinite(airport.lat) || !Number.isFinite(airport.lng)) {
    return null;
  }
  const key = airport.iata || `${airport.lat.toFixed(3)},${airport.lng.toFixed(3)}`;
  const cached = weatherCache.get(key);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < WEATHER_TTL_MS) {
    return { ...cached.data, fromCache: true };
  }

  const { signal, cleanup } = createTimeoutController(externalSignal, 8500);
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(airport.lat)}` +
      `&longitude=${encodeURIComponent(airport.lng)}` +
      `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,visibility,precipitation,snowfall` +
      `&wind_speed_unit=kmh&timezone=auto`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const cur = json?.current || {};
    const risk = evaluateAviationWeatherRisk({
      weatherCode: cur.weather_code,
      windSpeedKmh: cur.wind_speed_10m,
      windGustsKmh: cur.wind_gusts_10m,
      visibilityM: cur.visibility,
      precipitationMm: cur.precipitation,
      snowfallCm: cur.snowfall,
    });
    const data = {
      tempC: Number.isFinite(Number(cur.temperature_2m)) ? Math.round(Number(cur.temperature_2m)) : null,
      weatherCode: Number(cur.weather_code) || 0,
      windSpeedKmh: Math.round(Number(cur.wind_speed_10m) || 0),
      windGustsKmh: Math.round(Number(cur.wind_gusts_10m) || 0),
      windDir: windDegreesToCompass(cur.wind_direction_10m),
      visibilityKm: Number.isFinite(Number(cur.visibility))
        ? Number((Number(cur.visibility) / 1000).toFixed(1))
        : null,
      precipitationMm: Number(cur.precipitation) || 0,
      snowfallCm: Number(cur.snowfall) || 0,
      timezone: json?.timezone || '',
      observedAt: cur.time || new Date().toISOString(),
      risk,
      source: 'Open-Meteo',
      fromCache: false,
    };
    weatherCache.set(key, { fetchedAt: Date.now(), data });
    return data;
  } catch {
    return null;
  } finally {
    cleanup();
  }
}
