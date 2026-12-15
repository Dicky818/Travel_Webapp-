const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const osmCache = new Map();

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

export async function fetchOsmNearbyPois(category, bounds) {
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
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const nodes = (data?.elements || [])
        .filter((el) => Number.isFinite(el.lat) && Number.isFinite(el.lon))
        .slice(0, 75)
        .map((el) => ({
          id: `osm_${category}_${el.id}`,
          category,
          name:
            el.tags?.['name:zh'] ||
            el.tags?.['name:en'] ||
            el.tags?.name ||
            el.tags?.brand ||
            category.toUpperCase(),
          brand: el.tags?.brand || el.tags?.operator || '',
          hours: el.tags?.opening_hours || '',
          lat: el.lat,
          lng: el.lon,
        }));
      osmCache.set(cacheKey, nodes);
      return nodes;
    } catch {
      // try next mirror
    }
  }
  return [];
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
