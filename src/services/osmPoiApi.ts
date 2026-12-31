import { loadNationwideStations } from './japanRailService';
import { createTimeoutController } from '../utils/http';

export type OsmPoiCategory =
  | 'konbini'
  | 'drugstore'
  | 'cafe'
  | 'station'
  | 'toilet'
  | 'mall'
  | 'attraction'
  | 'shrine'
  | 'supermarket'
  | 'parking'
  | 'restaurant'
  | 'locker';

export interface MapBoundsLike {
  getSouth(): number;
  getWest(): number;
  getNorth(): number;
  getEast(): number;
}

export interface ClampedBbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface OsmPoi {
  id: string;
  osmId: string | number;
  category: string;
  name: string;
  jpName: string;
  enName: string;
  brand: string;
  operator: string;
  network: string;
  lines?: string[];
  stationRef: string;
  stationType: string;
  wheelchair: string;
  hours: string;
  lat: number;
  lng: number;
}

export type OsmPoiFetchSource = 'empty' | 'local' | 'cache' | 'aborted' | 'error' | 'overpass';

export interface OsmPoiFetchResult {
  pois: OsmPoi[];
  failed: boolean;
  source: OsmPoiFetchSource;
}

export interface StationPoiInput {
  id?: string;
  name?: string;
  jpName?: string;
  operator?: string;
  lines?: string[];
  lat?: number | string;
  lng?: number | string;
}

export interface StationTimetableLinks {
  yahooTransit: string;
  navitime: string;
  jorudan: string;
  googleMaps: string;
}

export interface StationPlatformInfo {
  ref: string;
  name: string;
  operator: string;
  wheelchair: string;
  shelter: string;
  tactile: string;
}

export interface StationLineInfo {
  name: string;
  enName: string;
  operator: string;
  colour: string;
  routeType: string;
  from: string;
  to: string;
  ref: string;
}

export interface StationPlatformsAndLinesResult {
  platforms: StationPlatformInfo[];
  lines: StationLineInfo[];
  fetched: boolean;
}

export interface PlaceSearchOptions {
  lat?: number | string | null;
  lng?: number | string | null;
  lang?: string;
  signal?: AbortSignal | null;
}

export interface PlaceSearchResult {
  id: string;
  name: string;
  fullAddress: string;
  lat: number;
  lng: number;
  source: 'photon' | 'nominatim';
}

export interface NearestFacilityHit {
  id: string;
  name: string;
  brand: string;
  lat: number;
  lng: number;
  distanceKm: number;
  walkMin: number;
}

export interface NearestJapanFacilitiesSummary {
  station: NearestFacilityHit | null;
  konbini: NearestFacilityHit | null;
  toilet: NearestFacilityHit | null;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

interface OverpassFetchOutcome {
  data: OverpassResponse | null;
  aborted: boolean;
  failed: boolean;
}

type LocalPoiTuple = [number, number, string?, string?, string?, string?];

interface RawLocalPoiDataset {
  source?: string;
  generatedAt?: string;
  category?: string;
  count?: number;
  fields?: string[];
  items?: LocalPoiTuple[];
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    countrycode?: string;
    name?: string;
    street?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_type?: string;
    osm_id?: number | string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface NominatimItem {
  place_id: number | string;
  display_name: string;
  lat: string;
  lon: string;
}

const OVERPASS_ENDPOINTS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

let lastOverpassError = '';
export function getLastOverpassError(): string {
  return lastOverpassError;
}

let preferredEndpointIdx = 0;
let lastOverpassRequestAt = 0;
let overpassPaceChain: Promise<void> = Promise.resolve();

const osmCache = new Map<string, OsmPoi[]>();
const stationDetailCache = new Map<string, StationPlatformsAndLinesResult>();
const placeSearchCache = new Map<string, PlaceSearchResult[]>();
const MAX_PLACE_SEARCH_CACHE = 80;

function paceOverpassRequest(externalSignal: AbortSignal | null, minSpacingMs = 260): Promise<void> {
  const run = async (): Promise<void> => {
    if (externalSignal?.aborted) return;
    const wait = Math.max(0, lastOverpassRequestAt + minSpacingMs - Date.now());
    if (wait > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, wait));
    }
    lastOverpassRequestAt = Date.now();
  };
  const next = overpassPaceChain.then(run, run);
  overpassPaceChain = next.catch(() => {});
  return next;
}

export function clampBboxAroundCenter(
  south: number,
  west: number,
  north: number,
  east: number,
  maxLatSpan = 0.036,
  maxLngSpan = 0.044,
): ClampedBbox {
  const cLat = (south + north) / 2;
  const cLng = (west + east) / 2;
  const halfLat = Math.min(Math.abs(north - south) / 2, maxLatSpan / 2);
  const halfLng = Math.min(Math.abs(east - west) / 2, maxLngSpan / 2);
  return {
    south: cLat - halfLat,
    west: cLng - halfLng,
    north: cLat + halfLat,
    east: cLng + halfLng,
  };
}

export function buildOverpassQuery(
  category: string,
  south: number,
  west: number,
  north: number,
  east: number,
): string {
  const clamped = clampBboxAroundCenter(south, west, north, east);
  const bbox = `${clamped.south.toFixed(4)},${clamped.west.toFixed(4)},${clamped.north.toFixed(4)},${clamped.east.toFixed(4)}`;
  const filters: Record<string, string> = {
    konbini: `nwr["shop"="convenience"](${bbox});`,
    drugstore: `nwr["shop"="chemist"](${bbox});nwr["amenity"="pharmacy"](${bbox});`,
    cafe: `nwr["amenity"="cafe"](${bbox});`,
    station: `nwr["railway"~"^(station|halt)$"](${bbox});`,
    toilet: `nwr["amenity"="toilets"](${bbox});`,
    mall: `nwr["shop"="mall"](${bbox});nwr["shop"="department_store"](${bbox});`,
    attraction: `nwr["tourism"~"^(attraction|viewpoint|museum|theme_park)$"](${bbox});`,
    shrine: `nwr["amenity"="place_of_worship"](${bbox});nwr["historic"="castle"](${bbox});`,
    supermarket: `nwr["shop"="supermarket"](${bbox});`,
    parking: `nwr["amenity"="parking"](${bbox});`,
    restaurant: `nwr["amenity"~"^(restaurant|fast_food)$"](${bbox});`,
    locker: `nwr["amenity"~"^(luggage_locker|locker|left_luggage)$"](${bbox});nwr["vending"="luggage_locker"](${bbox});`,
  };
  const body = filters[category] || filters.konbini;
  return `[out:json][timeout:12];(${body});out center 80;`;
}

async function fetchOverpassJson(
  query: string,
  externalSignal: AbortSignal | null = null,
  timeoutMs = 9000,
): Promise<OverpassFetchOutcome> {
  const total = OVERPASS_ENDPOINTS.length;
  for (let attempt = 0; attempt < total * 2; attempt += 1) {
    if (externalSignal?.aborted) {
      return { data: null, aborted: true, failed: false };
    }
    const idx = (preferredEndpointIdx + attempt) % total;
    const endpoint = OVERPASS_ENDPOINTS[idx];

    if (attempt >= total) {
      await new Promise<void>((resolve) => setTimeout(resolve, 600));
    }
    await paceOverpassRequest(externalSignal);
    if (externalSignal?.aborted) {
      return { data: null, aborted: true, failed: false };
    }

    const { signal, cleanup } = createTimeoutController(externalSignal, timeoutMs);
    try {
      // Simple CORS request (no custom headers) -> no preflight, works on Safari/Firefox
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal,
      });
      const text = await res.text();
      if (!res.ok) {
        lastOverpassError = `${new URL(endpoint).host} HTTP ${res.status}`;
        continue;
      }
      let data: OverpassResponse | null = null;
      try {
        data = JSON.parse(text) as OverpassResponse;
      } catch {
        lastOverpassError = `${new URL(endpoint).host} non-JSON`;
        continue;
      }
      if (!Array.isArray(data?.elements)) {
        lastOverpassError = `${new URL(endpoint).host} no elements`;
        continue;
      }
      preferredEndpointIdx = idx;
      lastOverpassError = '';
      return { data, aborted: false, failed: false };
    } catch (err: unknown) {
      if (externalSignal?.aborted) {
        return { data: null, aborted: true, failed: false };
      }
      const errMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message?: unknown }).message)
            : '';
      lastOverpassError = `${new URL(endpoint).host} ${errMsg || 'network error'}`;
    } finally {
      cleanup();
    }
  }
  return { data: null, aborted: false, failed: true };
}

async function fetchLocalOsmStations(bounds: MapBoundsLike): Promise<OsmPoi[]> {
  try {
    const dataset = await loadNationwideStations();
    const stations = dataset?.stations || [];
    if (!stations.length) return [];

    const south = bounds.getSouth();
    const west = bounds.getWest();
    const north = bounds.getNorth();
    const east = bounds.getEast();
    const cLat = (south + north) / 2;
    const cLng = (west + east) / 2;

    const hits: Array<{ st: (typeof stations)[number]; distSq: number }> = [];
    for (const st of stations) {
      if (
        Number.isFinite(st.lat) &&
        Number.isFinite(st.lng) &&
        st.lat >= south &&
        st.lat <= north &&
        st.lng >= west &&
        st.lng <= east
      ) {
        const dLat = st.lat - cLat;
        const dLng = st.lng - cLng;
        hits.push({ st, distSq: dLat * dLat + dLng * dLng });
      }
    }

    hits.sort((a, b) => a.distSq - b.distSq);
    return hits.slice(0, 90).map(({ st }) => ({
      id: st.id,
      osmId: st.id,
      category: 'station',
      name: st.name,
      jpName: st.jpName || st.name,
      enName: st.enName || '',
      brand: '',
      operator: st.operator || '',
      network: Array.isArray(st.lines) ? st.lines.slice(0, 3).join(' · ') : '',
      lines: Array.isArray(st.lines) ? st.lines : [],
      stationRef: '',
      stationType: st.rawCat || st.catGroup || 'station',
      wheelchair: '',
      hours: '',
      lat: st.lat,
      lng: st.lng,
    }));
  } catch {
    return [];
  }
}

const localPoiPromises: Record<string, Promise<RawLocalPoiDataset | null>> = {};

export function isWithinJapanBounds(
  south: number,
  west: number,
  north: number,
  east: number,
): boolean {
  return north >= 20.0 && south <= 46.5 && east >= 122.0 && west <= 154.5;
}

const LOCAL_POI_CATEGORIES = new Set<string>([
  'konbini',
  'drugstore',
  'cafe',
  'toilet',
  'mall',
  'attraction',
  'shrine',
  'supermarket',
  'parking',
  'restaurant',
  'locker',
]);

function loadLocalJapanPoiDataset(category: string): Promise<RawLocalPoiDataset | null> {
  if (!localPoiPromises[category]) {
    const loaders: Record<string, () => Promise<{ default?: unknown }>> = {
      konbini: () => import('../data/nationwide/jp-poi-konbini.json'),
      drugstore: () => import('../data/nationwide/jp-poi-drugstore.json'),
      cafe: () => import('../data/nationwide/jp-poi-cafe.json'),
      toilet: () => import('../data/nationwide/jp-poi-toilet.json'),
      mall: () => import('../data/nationwide/jp-poi-mall.json'),
      attraction: () => import('../data/nationwide/jp-poi-attraction.json'),
      shrine: () => import('../data/nationwide/jp-poi-shrine.json'),
      supermarket: () => import('../data/nationwide/jp-poi-supermarket.json'),
      parking: () => import('../data/nationwide/jp-poi-parking.json'),
      restaurant: () => import('../data/nationwide/jp-poi-restaurant.json'),
      locker: () => import('../data/nationwide/jp-poi-locker.json'),
    };
    const loader = loaders[category];
    if (!loader) return Promise.resolve(null);
    localPoiPromises[category] = loader()
      .then((mod) => ((mod?.default || mod || null) as unknown as RawLocalPoiDataset | null))
      .catch(() => null);
  }
  return localPoiPromises[category];
}

function lowerBoundLat(items: LocalPoiTuple[], targetLat: number): number {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (items[mid][0] < targetLat) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

async function fetchLocalJapanPois(
  category: string,
  bounds: MapBoundsLike,
): Promise<OsmPoi[] | null> {
  const dataset = await loadLocalJapanPoiDataset(category);
  const items = dataset?.items;
  if (!Array.isArray(items) || !items.length) return null;

  const south = bounds.getSouth();
  const west = bounds.getWest();
  const north = bounds.getNorth();
  const east = bounds.getEast();
  const cLat = (south + north) / 2;
  const cLng = (west + east) / 2;

  const startIdx = lowerBoundLat(items, south);
  const hits: Array<{ idx: number; row: LocalPoiTuple; distSq: number }> = [];
  for (let i = startIdx; i < items.length; i += 1) {
    const row = items[i];
    const lat = row[0];
    if (lat > north) break;
    const lng = row[1];
    if (lng >= west && lng <= east) {
      const dLat = lat - cLat;
      const dLng = lng - cLng;
      hits.push({ idx: i, row, distSq: dLat * dLat + dLng * dLng });
    }
  }

  hits.sort((a, b) => a.distSq - b.distSq);
  return hits.slice(0, 85).map(({ idx, row }) => {
    const lat = row[0];
    const lng = row[1];
    const name = row[2] || '';
    const brand = row[3] || '';
    const hours = row[4] || '';
    const wheelchair = row[5] || '';
    return {
      id: `jp_${category}_${idx}`,
      osmId: idx,
      category,
      name: name || brand || category.toUpperCase(),
      jpName: name || '',
      enName: '',
      brand,
      operator: '',
      network: '',
      stationRef: '',
      stationType: '',
      wheelchair,
      hours,
      lat,
      lng,
    };
  });
}

export async function fetchOsmNearbyPoisWithStatus(
  category: string,
  bounds: MapBoundsLike | null | undefined,
  externalSignal: AbortSignal | null = null,
): Promise<OsmPoiFetchResult> {
  if (!bounds) return { pois: [], failed: false, source: 'empty' };

  const south = bounds.getSouth();
  const west = bounds.getWest();
  const north = bounds.getNorth();
  const east = bounds.getEast();
  const inJapan = isWithinJapanBounds(south, west, north, east);

  // Local-first real OSM Japan stations (9,248 stations, 0ms latency, 100% reliable)
  if (category === 'station' && inJapan) {
    const localStations = await fetchLocalOsmStations(bounds);
    return { pois: localStations, failed: false, source: 'local' };
  }

  // Local-first real OSM Japan POIs extracted from Geofabrik japan-latest.osm.pbf
  if (inJapan && LOCAL_POI_CATEGORIES.has(category)) {
    const localPois = await fetchLocalJapanPois(category, bounds);
    if (localPois !== null) {
      return { pois: localPois, failed: false, source: 'local' };
    }
  }

  // Outside Japan (or fallback if local dataset unavailable): query live Overpass API
  const clamped = clampBboxAroundCenter(south, west, north, east);
  const cacheKey = `${category}_${clamped.south.toFixed(3)}_${clamped.west.toFixed(3)}_${clamped.north.toFixed(3)}_${clamped.east.toFixed(3)}`;
  const cachedPois = osmCache.get(cacheKey);
  if (cachedPois) {
    return { pois: cachedPois, failed: false, source: 'cache' };
  }

  const query = buildOverpassQuery(category, south, west, north, east);
  const { data, aborted, failed } = await fetchOverpassJson(query, externalSignal, 10500);

  if (aborted) return { pois: [], failed: false, source: 'aborted' };
  if (failed || !data) return { pois: [], failed: true, source: 'error' };

  const seen = new Set<string>();
  const pois: OsmPoi[] = [];
  for (const el of data.elements || []) {
    const lat = Number.isFinite(el.lat) ? el.lat : el.center?.lat;
    const lng = Number.isFinite(el.lon) ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      continue;
    }
    const dedupKey = `${el.type}_${el.id}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const tags = el.tags || {};
    pois.push({
      id: `osm_${category}_${el.type}_${el.id}`,
      osmId: el.id,
      category,
      name:
        tags['name:zh'] ||
        tags['name:zh-Hant'] ||
        tags.name ||
        tags['name:en'] ||
        tags.brand ||
        category.toUpperCase(),
      jpName: tags['name:ja'] || tags.name || '',
      enName: tags['name:en'] || '',
      brand: tags.brand || '',
      operator: tags.operator || '',
      network: tags.network || '',
      stationRef: tags.ref || '',
      stationType: tags.station || tags.subway || tags.railway || '',
      wheelchair: tags.wheelchair || '',
      hours: tags.opening_hours || '',
      lat,
      lng,
    });
    if (pois.length >= 80) break;
  }

  osmCache.set(cacheKey, pois);
  return { pois, failed: false, source: 'overpass' };
}

export async function fetchOsmNearbyPois(
  category: string,
  bounds: MapBoundsLike | null | undefined,
  externalSignal: AbortSignal | null = null,
): Promise<OsmPoi[]> {
  const { pois } = await fetchOsmNearbyPoisWithStatus(category, bounds, externalSignal);
  return pois;
}

function sortPlatformRef(a: StationPlatformInfo, b: StationPlatformInfo): number {
  const na = parseInt(String(a.ref || a.name || '').replace(/[^\d]/g, ''), 10);
  const nb = parseInt(String(b.ref || b.name || '').replace(/[^\d]/g, ''), 10);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return String(a.ref || a.name).localeCompare(String(b.ref || b.name));
}

export function buildStationTimetableLinks(poi: StationPoiInput = {}): StationTimetableLinks {
  const cleanJp = String(poi.jpName || poi.name || '')
    .replace(/[（(][^（）()]*[）)]/g, '')
    .replace(/駅$/, '')
    .trim();
  const query = encodeURIComponent(cleanJp || poi.name || '');
  const lat = Number(poi.lat);
  const lng = Number(poi.lng);
  return {
    yahooTransit: `https://transit.yahoo.co.jp/station/search?q=${query}`,
    navitime: `https://www.navitime.co.jp/diagram/search?word=${query}`,
    jorudan: `https://www.jorudan.co.jp/time/eki_${query}.html`,
    googleMaps:
      Number.isFinite(lat) && Number.isFinite(lng)
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${cleanJp || poi.name || 'station'} 駅`)}&center=${lat},${lng}`
        : `https://www.google.com/maps/search/?api=1&query=${query}`,
  };
}

/**
 * Fetches REAL OpenStreetMap railway platforms (1番線, 2番線...) and passing rail/subway routes
 * around a station via Overpass API. Never fabricates estimated schedules.
 */
export async function fetchStationPlatformsAndLines(
  poi: StationPoiInput | null | undefined,
): Promise<StationPlatformsAndLinesResult> {
  const fallbackLines: StationLineInfo[] = Array.isArray(poi?.lines)
    ? poi.lines.map((ln) => ({
        name: ln,
        enName: '',
        operator: poi.operator || '',
        colour: '',
        routeType: 'train',
        from: '',
        to: '',
        ref: '',
      }))
    : [];

  if (!poi || !Number.isFinite(Number(poi.lat)) || !Number.isFinite(Number(poi.lng))) {
    return { platforms: [], lines: fallbackLines, fetched: true };
  }
  const latNum = Number(poi.lat);
  const lngNum = Number(poi.lng);
  const cacheKey = `${poi.id}_${latNum.toFixed(4)}_${lngNum.toFixed(4)}`;
  const cachedDetail = stationDetailCache.get(cacheKey);
  if (cachedDetail) {
    return cachedDetail;
  }

  const lat = latNum.toFixed(5);
  const lng = lngNum.toFixed(5);
  const query = `[out:json][timeout:10];(
    nwr["railway"="platform"](around:220,${lat},${lng});
    nwr["public_transport"="platform"]["train"="yes"](around:220,${lat},${lng});
    nwr["public_transport"="platform"]["subway"="yes"](around:220,${lat},${lng});
    rel["type"="route"]["route"~"^(train|subway|light_rail|monorail|tram)$"](around:160,${lat},${lng});
  );out tags 120;`;

  const { data } = await fetchOverpassJson(query, null, 9500);
  if (data?.elements) {
    const platformMap = new Map<string, StationPlatformInfo>();
    const lineMap = new Map<string, StationLineInfo>();

    for (const el of data.elements) {
      const tags = el.tags || {};
      if (el.type === 'relation' && tags.type === 'route') {
        const lineName = tags['name:ja'] || tags.name || tags['name:en'] || tags.ref || '';
        if (!lineName) continue;
        const key = `${lineName}|${tags.operator || ''}`;
        if (!lineMap.has(key)) {
          lineMap.set(key, {
            name: lineName,
            enName: tags['name:en'] || '',
            operator: tags.operator || tags.network || '',
            colour: tags.colour || tags.color || '',
            routeType: tags.route || 'train',
            from: tags.from || '',
            to: tags.to || '',
            ref: tags.ref || '',
          });
        }
        continue;
      }

      if (tags.railway === 'platform' || tags.public_transport === 'platform') {
        const rawRef = String(tags.local_ref || tags.ref || '').trim();
        const rawName = String(tags.name || tags['name:ja'] || tags['name:en'] || '').trim();
        const pieces = rawRef
          ? rawRef
              .split(/[;,]/)
              .map((p) => p.trim())
              .filter(Boolean)
          : rawName
            ? [rawName]
            : [];

        for (const piece of pieces) {
          const pKey = piece.toLowerCase();
          if (!platformMap.has(pKey)) {
            platformMap.set(pKey, {
              ref: piece,
              name: rawName && rawName !== piece ? rawName : '',
              operator: tags.operator || '',
              wheelchair: tags.wheelchair || '',
              shelter: tags.shelter || '',
              tactile: tags.tactile_paving || '',
            });
          }
        }
      }
    }

    const lines = lineMap.size > 0 ? Array.from(lineMap.values()).slice(0, 20) : fallbackLines;
    const result: StationPlatformsAndLinesResult = {
      platforms: Array.from(platformMap.values()).sort(sortPlatformRef).slice(0, 32),
      lines,
      fetched: true,
    };
    stationDetailCache.set(cacheKey, result);
    return result;
  }

  return { platforms: [], lines: fallbackLines, fetched: true };
}

function setPlaceSearchCache(key: string, value: PlaceSearchResult[]): void {
  if (placeSearchCache.size >= MAX_PLACE_SEARCH_CACHE) {
    const oldestKey = placeSearchCache.keys().next().value;
    if (oldestKey !== undefined) placeSearchCache.delete(oldestKey);
  }
  placeSearchCache.set(key, value);
}

function mapPhotonLang(lang: string | undefined): 'en' | 'default' {
  // Photon only supports: default, en, de, fr (passing ja/zh-HK returns HTTP 400).
  return String(lang || '').toLowerCase().startsWith('en') ? 'en' : 'default';
}

export async function searchJapanPlace(
  query: string | null | undefined,
  countryCode = 'jp',
  options: PlaceSearchOptions = {},
): Promise<PlaceSearchResult[]> {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const { lat, lng, lang, signal: externalSignal = null } = options || {};
  if (externalSignal?.aborted) return [];

  const cc = countryCode ? String(countryCode).toLowerCase() : '';
  const hasBias = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
  const biasLat = hasBias ? Number(lat) : cc === 'jp' ? 35.6812 : null;
  const biasLng = hasBias ? Number(lng) : cc === 'jp' ? 139.7671 : null;
  const photonLang = mapPhotonLang(lang);

  const cacheKey = `${cc}|${photonLang}|${biasLat !== null ? biasLat.toFixed(1) : ''}|${biasLng !== null ? biasLng.toFixed(1) : ''}|${trimmed.toLowerCase()}`;
  const cachedResults = placeSearchCache.get(cacheKey);
  if (cachedResults) {
    return cachedResults;
  }

  // 1. Primary: Komoot Photon (optimized for type-as-you-type autocomplete)
  {
    const { signal, cleanup } = createTimeoutController(externalSignal, 5500);
    try {
      const biasParam =
        biasLat !== null && biasLng !== null
          ? `&lat=${encodeURIComponent(biasLat.toFixed(4))}&lon=${encodeURIComponent(biasLng.toFixed(4))}`
          : '';
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=6&lang=${photonLang}${biasParam}`;
      const res = await fetch(url, { signal });
      if (res.ok) {
        const data = (await res.json()) as PhotonResponse;
        const features = Array.isArray(data?.features) ? data.features : [];
        const ccFiltered = cc
          ? features.filter((f) => String(f?.properties?.countrycode || '').toLowerCase() === cc)
          : features;
        const chosen = ccFiltered.length > 0 ? ccFiltered : features;
        const mapped = chosen
          .map((f, idx): PlaceSearchResult | null => {
            const coords = f?.geometry?.coordinates;
            if (!Array.isArray(coords) || coords.length < 2) return null;
            const itemLng = Number(coords[0]);
            const itemLat = Number(coords[1]);
            if (!Number.isFinite(itemLat) || !Number.isFinite(itemLng)) return null;
            const props = f?.properties || {};
            const name = props.name || props.street || props.city || trimmed;
            const fullAddress = [
              props.name,
              props.street,
              props.district,
              props.city,
              props.state,
              props.country,
            ]
              .filter(Boolean)
              .join(', ');
            return {
              id: `ph_${props.osm_type || 'x'}_${props.osm_id || idx}`,
              name,
              fullAddress: fullAddress || name,
              lat: itemLat,
              lng: itemLng,
              source: 'photon',
            };
          })
          .filter((item): item is PlaceSearchResult => item !== null);

        if (mapped.length > 0) {
          setPlaceSearchCache(cacheKey, mapped);
          return mapped;
        }
      }
    } catch {
      if (externalSignal?.aborted) return [];
      // Fall through to Nominatim fallback
    } finally {
      cleanup();
    }
  }

  if (externalSignal?.aborted) return [];

  // 2. Fallback: OpenStreetMap Nominatim
  {
    const { signal, cleanup } = createTimeoutController(externalSignal, 6500);
    try {
      const ccParam = cc ? `&countrycodes=${encodeURIComponent(cc)}` : '';
      const url = `https://nominatim.openstreetmap.org/search?format=json${ccParam}&limit=6&addressdetails=1&q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal,
      });
      if (!res.ok) return [];
      const list = (await res.json()) as NominatimItem[] | null;
      const mapped: PlaceSearchResult[] = (list || [])
        .map((item) => ({
          id: String(item.place_id),
          name: item.display_name.split(',')[0],
          fullAddress: item.display_name,
          lat: Number(item.lat),
          lng: Number(item.lon),
          source: 'nominatim' as const,
        }))
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));

      if (mapped.length > 0) {
        setPlaceSearchCache(cacheKey, mapped);
      }
      return mapped;
    } catch {
      return [];
    } finally {
      cleanup();
    }
  }
}

export async function findNearestJapanFacilities(
  lat: number | string,
  lng: number | string,
): Promise<NearestJapanFacilitiesSummary | null> {
  const oLat = Number(lat);
  const oLng = Number(lng);
  if (!Number.isFinite(oLat) || !Number.isFinite(oLng)) return null;
  if (!isWithinJapanBounds(oLat - 0.02, oLng - 0.02, oLat + 0.02, oLng + 0.02)) {
    return null;
  }

  const { estimateTransitMinutes, findNearestCandidate } = await import('../utils/geo');
  const span = 0.028;
  const bounds: MapBoundsLike = {
    getSouth: () => oLat - span,
    getWest: () => oLng - span,
    getNorth: () => oLat + span,
    getEast: () => oLng + span,
  };

  const categories = ['station', 'konbini', 'toilet'] as const;
  const results = await Promise.all(
    categories.map((cat) => fetchOsmNearbyPoisWithStatus(cat, bounds)),
  );

  const summary: NearestJapanFacilitiesSummary = {
    station: null,
    konbini: null,
    toilet: null,
  };
  categories.forEach((cat, idx) => {
    const pois = results[idx]?.pois || [];
    const hit = findNearestCandidate(oLat, oLng, pois);
    if (hit?.item) {
      summary[cat] = {
        id: hit.item.id,
        name: hit.item.name,
        brand: hit.item.brand || '',
        lat: hit.item.lat,
        lng: hit.item.lng,
        distanceKm: hit.distanceKm,
        walkMin: estimateTransitMinutes(hit.distanceKm, 'walk'),
      };
    } else {
      summary[cat] = null;
    }
  });

  return summary;
}
