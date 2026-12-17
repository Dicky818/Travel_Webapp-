const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const osmCache = new Map();
const stationDetailCache = new Map();

function buildOverpassQuery(category, south, west, north, east) {
  const bbox = `${south.toFixed(4)},${west.toFixed(4)},${north.toFixed(4)},${east.toFixed(4)}`;
  const filters = {
    konbini: `node["shop"="convenience"](${bbox});`,
    drugstore: `node["shop"="chemist"](${bbox});node["amenity"="pharmacy"](${bbox});`,
    cafe: `node["amenity"="cafe"](${bbox});`,
    station: `node["railway"~"^(station|halt)$"](${bbox});`,
    toilet: `node["amenity"="toilets"](${bbox});`,
  };
  const body = filters[category] || filters.konbini;
  return `[out:json][timeout:10];(${body});out body 75;`;
}

function combineSignals(externalSignal, timeoutMs) {
  const timeoutSig = AbortSignal.timeout(timeoutMs);
  if (!externalSignal) return timeoutSig;
  if (typeof AbortSignal.any === 'function') {
    return AbortSignal.any([externalSignal, timeoutSig]);
  }
  return externalSignal;
}

export async function fetchOsmNearbyPois(category, bounds, externalSignal = null) {
  if (!bounds) return [];
  const south = bounds.getSouth();
  const west = bounds.getWest();
  const north = bounds.getNorth();
  const east = bounds.getEast();
  const cacheKey = `${category}_${south.toFixed(2)}_${west.toFixed(2)}_${north.toFixed(2)}_${east.toFixed(2)}`;
  if (osmCache.has(cacheKey)) {
    return osmCache.get(cacheKey);
  }

  const query = buildOverpassQuery(category, south, west, north, east);

  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (externalSignal?.aborted) return [];
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: combineSignals(externalSignal, 9500),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const nodes = (data?.elements || [])
        .filter((el) => Number.isFinite(el.lat) && Number.isFinite(el.lon))
        .slice(0, 75)
        .map((el) => {
          const tags = el.tags || {};
          return {
            id: `osm_${category}_${el.id}`,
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
            lat: el.lat,
            lng: el.lon,
          };
        });
      osmCache.set(cacheKey, nodes);
      return nodes;
    } catch (err) {
      if (externalSignal?.aborted || err?.name === 'AbortError') return [];
      // try next mirror
    }
  }
  return [];
}

function sortPlatformRef(a, b) {
  const na = parseInt(String(a.ref || a.name || '').replace(/[^\d]/g, ''), 10);
  const nb = parseInt(String(b.ref || b.name || '').replace(/[^\d]/g, ''), 10);
  if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
  return String(a.ref || a.name).localeCompare(String(b.ref || b.name));
}

export function buildStationTimetableLinks(poi = {}) {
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
export async function fetchStationPlatformsAndLines(poi) {
  if (!poi || !Number.isFinite(poi.lat) || !Number.isFinite(poi.lng)) {
    return { platforms: [], lines: [], fetched: true };
  }
  const cacheKey = `${poi.id}_${poi.lat.toFixed(4)}_${poi.lng.toFixed(4)}`;
  if (stationDetailCache.has(cacheKey)) {
    return stationDetailCache.get(cacheKey);
  }

  const lat = Number(poi.lat).toFixed(5);
  const lng = Number(poi.lng).toFixed(5);
  const query = `[out:json][timeout:10];(
    nwr["railway"="platform"](around:220,${lat},${lng});
    nwr["public_transport"="platform"]["train"="yes"](around:220,${lat},${lng});
    nwr["public_transport"="platform"]["subway"="yes"](around:220,${lat},${lng});
    rel["type"="route"]["route"~"^(train|subway|light_rail|monorail|tram)$"](around:160,${lat},${lng});
  );out tags 120;`;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(9500),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const elements = data?.elements || [];

      const platformMap = new Map();
      const lineMap = new Map();

      for (const el of elements) {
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

      const result = {
        platforms: Array.from(platformMap.values()).sort(sortPlatformRef).slice(0, 32),
        lines: Array.from(lineMap.values()).slice(0, 20),
        fetched: true,
      };
      stationDetailCache.set(cacheKey, result);
      return result;
    } catch {
      // try next mirror
    }
  }

  return { platforms: [], lines: [], fetched: true };
}

export async function searchJapanPlace(query, countryCode = 'jp') {
  if (!query || !query.trim()) return [];
  try {
    const cc = countryCode ? `&countrycodes=${encodeURIComponent(countryCode.toLowerCase())}` : '';
    const url = `https://nominatim.openstreetmap.org/search?format=json${cc}&limit=6&addressdetails=1&q=${encodeURIComponent(query.trim())}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const list = await res.json();
    return (list || []).map((item) => ({
      id: String(item.place_id),
      name: item.display_name.split(',')[0],
      fullAddress: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
    }));
  } catch {
    return [];
  }
}
