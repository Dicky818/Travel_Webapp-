export const EMPTY_FC = { type: 'FeatureCollection', features: [] };

export const BASEMAP_OPTIONS = [
  { id: 'openfreemap', key: 'map.basemapOpenFreeMap' },
  { id: 'osm', key: 'map.basemapOsm' },
  { id: 'gsi', key: 'map.basemapGsi' },
  { id: 'carto', key: 'map.basemapCarto' },
];

export const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

function createRasterStyle({ id, tiles, attribution, maxzoom = 19 }) {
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

export function getMapStyle(basemapId = 'openfreemap') {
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

export function isValidLatLng(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
}

export function toLngLat(lat, lng) {
  if (!isValidLatLng(lat, lng)) return null;
  return [Number(lng), Number(lat)];
}

export function latLngPathToCoords(pts) {
  if (!Array.isArray(pts)) return [];
  const out = [];
  for (const pt of pts) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const coord = toLngLat(pt[0], pt[1]);
    if (coord) out.push(coord);
  }
  return out;
}

export function buildNationwideRailGeoJson(railDataset, toggles = {}) {
  const solidFeatures = [];
  const shinkansenFeatures = [];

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
        const feature = {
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
  trip,
  visibleDayIds = {},
  realRoutesByLegKey = {},
  helpers = {},
) {
  const {
    getDayColor = () => '#0b5cab',
    buildLegCacheKey = () => '',
    haversineKm = () => 0,
    formatModeLabel = (m) => m,
    realBadge = 'Road',
  } = helpers;

  const solidFeatures = [];
  const dashedFeatures = [];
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
      const rawPts =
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
      const feature = {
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

export function buildImportedTracksGeoJson(importedTracks = []) {
  const features = [];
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

export function buildRailHighlightGeoJson(selectedRailHighlight) {
  if (!selectedRailHighlight?.segments?.length) return EMPTY_FC;
  const color = selectedRailHighlight.color || '#0b5cab';
  const name = selectedRailHighlight.name || '';
  const features = [];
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

export function buildMeasureGeoJson(measurePoints = []) {
  const coords = latLngPathToCoords(measurePoints);
  const line =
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

  const points = {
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
 * Lightweight extension hook for future PMTiles offline vector archives (`pmtiles://`).
 * Callers can dynamically import `pmtiles` and register its Protocol handler without
 * bloating the default MapLibre engine chunk.
 */
export function registerOptionalPmtilesProtocol(maplibregl, handler) {
  if (maplibregl && typeof maplibregl.addProtocol === 'function' && typeof handler === 'function') {
    maplibregl.addProtocol('pmtiles', handler);
    return true;
  }
  return false;
}
