import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Crosshair,
  Globe,
  Layers,
  Maximize2,
  Navigation,
  Play,
  RefreshCw,
  Ruler,
  TrainFront,
  X,
} from 'lucide-react';
import { buildGourmetLinks } from '../data/gourmetData';
import { matchCityCoords } from '../data/japanCities';
import { RAIL_CATEGORIES } from '../data/japanRailData';
import { getDayColor } from '../data/seedTrips';
import {
  buildAirportBoardLinks,
  getAirportByCode,
  loadGlobalAirports,
  queryAirportsInBounds,
} from '../services/airportService';
import { fetchLiveAdsbAircraftInBounds } from '../services/aviationApi';
import { loadNationwideRailways, loadNationwideStations } from '../services/japanRailService';
import {
  buildStationTimetableLinks,
  fetchOsmNearbyPoisWithStatus,
  fetchStationPlatformsAndLines,
  getLastOverpassError,
} from '../services/osmPoiApi';
import { buildLegCacheKey } from '../services/routingApi';
import { formatMoney } from '../utils/currency';
import { escapeHtml, haversineKm } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import {
  buildAirportPinSpec,
  buildLiveAircraftPinSpec,
  buildNumberedStopPinHtml,
  buildOsmPoiPinSpec,
  buildVectorPinHtml,
  getKonbiniBrandTheme,
} from '../utils/mapPinIcons';
import {
  BASEMAP_OPTIONS,
  EMPTY_FC,
  buildFlightArcsGeoJson,
  buildImportedTracksGeoJson,
  buildItineraryRoutesGeoJson,
  buildMeasureGeoJson,
  buildNationwideRailGeoJson,
  buildRailHighlightGeoJson,
  buildVisitedCountriesGeoJson,
  getMapStyle,
  isValidLatLng,
} from '../utils/mapStyleBuilder';
import { parseFormattedNoteLines } from '../utils/noteFormatter';
import { buildTripReplayWaypoints, loadWorldCountriesGeoJson } from '../utils/passportEngine';
import TripReplayOverlay from './TripReplayOverlay';

let maplibrePromise = null;
function loadMapLibre() {
  if (!maplibrePromise) {
    maplibrePromise = Promise.all([
      import('maplibre-gl'),
      import('maplibre-gl/dist/maplibre-gl.css'),
      import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
    ]).then(([mod, , workerMod]) => {
      const ml = mod.default || mod;
      if (typeof ml.setWorkerUrl === 'function' && workerMod?.default) {
        ml.setWorkerUrl(workerMod.default);
      }
      return ml;
    });
  }
  return maplibrePromise;
}

let superclusterPromise = null;
function loadSupercluster() {
  if (!superclusterPromise) {
    superclusterPromise = import('supercluster')
      .then((mod) => mod.default || mod)
      .catch(() => null);
  }
  return superclusterPromise;
}

function isWebglSupported() {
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

const OSM_CLUSTER_COLORS = {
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

const OSM_Z_INDEX = {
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

const OSM_CATEGORIES = [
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
];

const OSM_LAYER_GROUPS = [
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

function createOsmCategoryMap(initialVal) {
  return Object.fromEntries(
    OSM_CATEGORIES.map((cat) => [cat, typeof initialVal === 'function' ? initialVal(cat) : initialVal]),
  );
}

function extractAirportIata(raw) {
  const m = String(raw || '')
    .toUpperCase()
    .match(/\b([A-Z]{3})\b/);
  return m ? m[1] : '';
}

const VECTOR_SOURCE_IDS = [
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
];

function ensureCustomSourcesAndLayers(map) {
  VECTOR_SOURCE_IDS.forEach((id) => {
    if (!map.getSource(id)) {
      map.addSource(id, { type: 'geojson', data: EMPTY_FC });
    }
  });

  if (!map.getLayer('jp-visited-countries-fill')) {
    map.addLayer({
      id: 'jp-visited-countries-fill',
      type: 'fill',
      source: 'jp-visited-countries',
      paint: {
        'fill-color': ['get', 'fillColor'],
        'fill-opacity': ['get', 'fillOpacity'],
      },
    });
  }

  if (!map.getLayer('jp-visited-countries-line')) {
    map.addLayer({
      id: 'jp-visited-countries-line',
      type: 'line',
      source: 'jp-visited-countries',
      paint: {
        'line-color': ['get', 'lineColor'],
        'line-width': 1.4,
        'line-opacity': 0.85,
      },
    });
  }

  if (!map.getLayer('jp-nationwide-rail-solid')) {
    map.addLayer({
      id: 'jp-nationwide-rail-solid',
      type: 'line',
      source: 'jp-nationwide-rail-solid',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
      },
    });
  }

  if (!map.getLayer('jp-nationwide-rail-shinkansen')) {
    map.addLayer({
      id: 'jp-nationwide-rail-shinkansen',
      type: 'line',
      source: 'jp-nationwide-rail-shinkansen',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
        'line-dasharray': [3, 1.5],
      },
    });
  }

  if (!map.getLayer('jp-imported-tracks')) {
    map.addLayer({
      id: 'jp-imported-tracks',
      type: 'line',
      source: 'jp-imported-tracks',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 4,
        'line-opacity': 0.9,
        'line-dasharray': [2.5, 1.5],
      },
    });
  }

  if (!map.getLayer('jp-flight-arcs')) {
    map.addLayer({
      id: 'jp-flight-arcs',
      type: 'line',
      source: 'jp-flight-arcs',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
        'line-dasharray': [3, 2],
      },
    });
  }

  if (!map.getLayer('jp-itinerary-routes-solid')) {
    map.addLayer({
      id: 'jp-itinerary-routes-solid',
      type: 'line',
      source: 'jp-itinerary-routes-solid',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
      },
    });
  }

  if (!map.getLayer('jp-itinerary-routes-dashed')) {
    map.addLayer({
      id: 'jp-itinerary-routes-dashed',
      type: 'line',
      source: 'jp-itinerary-routes-dashed',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['get', 'width'],
        'line-opacity': ['get', 'opacity'],
        'line-dasharray': [2, 2],
      },
    });
  }

  if (!map.getLayer('jp-rail-highlight-casing')) {
    map.addLayer({
      id: 'jp-rail-highlight-casing',
      type: 'line',
      source: 'jp-rail-highlight',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': 8,
        'line-opacity': 0.92,
      },
    });
  }

  if (!map.getLayer('jp-rail-highlight-line')) {
    map.addLayer({
      id: 'jp-rail-highlight-line',
      type: 'line',
      source: 'jp-rail-highlight',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': 4.5,
        'line-opacity': 1,
      },
    });
  }

  if (!map.getLayer('jp-measure-line')) {
    map.addLayer({
      id: 'jp-measure-line',
      type: 'line',
      source: 'jp-measure-line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#0f172a',
        'line-width': 3,
        'line-dasharray': [2, 1.8],
      },
    });
  }

  if (!map.getLayer('jp-measure-points')) {
    map.addLayer({
      id: 'jp-measure-points',
      type: 'circle',
      source: 'jp-measure-points',
      paint: {
        'circle-radius': 5,
        'circle-color': ['get', 'color'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    });
  }

  if (!map.getLayer('jp-user-location')) {
    map.addLayer({
      id: 'jp-user-location',
      type: 'circle',
      source: 'jp-user-location',
      paint: {
        'circle-radius': 7,
        'circle-color': '#0b5cab',
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2.5,
      },
    });
  }
}

function setGeoJsonSource(map, sourceId, data) {
  if (!map) return;
  const src = map.getSource(sourceId);
  if (src && typeof src.setData === 'function') {
    src.setData(data || EMPTY_FC);
  }
}

function createMarkerElement(html, width, height, zIndex) {
  const el = document.createElement('div');
  el.className = 'jp-ml-marker';
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.style.zIndex = String(zIndex);
  el.innerHTML = html;
  return el;
}

function removeMarkerList(listRef) {
  if (!Array.isArray(listRef.current)) return;
  for (const m of listRef.current) {
    try {
      m.remove();
    } catch {
      // Ignore already detached markers
    }
  }
  listRef.current = [];
}

function renderLayerSwatch(meta) {
  if (meta.shape === 'square') {
    return (
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: 3,
          background: '#ea580c',
          borderTop: '3px solid #16a34a',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'circle-cross') {
    return (
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: '999px',
          background: '#ffffff',
          border: '2px solid #dc2626',
          color: '#dc2626',
          fontSize: 10,
          fontWeight: 900,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        +
      </span>
    );
  }
  if (meta.shape === 'teardrop') {
    return (
      <span
        style={{
          width: 13,
          height: 13,
          borderRadius: '50% 50% 50% 2px',
          transform: 'rotate(-45deg)',
          background: '#b45309',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'capsule') {
    return (
      <span
        style={{
          width: 16,
          height: 12,
          borderRadius: 4,
          background: meta.color || '#0b5cab',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'rounded') {
    return (
      <span
        style={{
          width: 13,
          height: 13,
          borderRadius: 4,
          background: meta.color,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'circle') {
    return (
      <span
        style={{
          width: 13,
          height: 13,
          borderRadius: '999px',
          background: meta.color,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  if (meta.shape === 'parking') {
    return (
      <span
        style={{
          width: 14,
          height: 14,
          borderRadius: 3,
          background: meta.color || '#2563eb',
          color: '#ffffff',
          fontSize: 9.5,
          fontWeight: 900,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        P
      </span>
    );
  }
  return (
    <span
      style={{
        width: 11,
        height: 11,
        borderRadius: 2,
        transform: 'rotate(45deg)',
        background: meta.color || '#0284c7',
        display: 'inline-block',
        flexShrink: 0,
      }}
    />
  );
}

function buildStationPopupHtml(poi, detailKey, lang, stationInfo = null, isLoading = false) {
  const links = buildStationTimetableLinks(poi);
  const metaParts = [poi.operator, poi.network, poi.stationRef].filter(Boolean);
  let bodyHtml = '';

  if (isLoading) {
    bodyHtml = `<div style="font-size:11px;color:#64748b;margin:4px 0;">${escapeHtml(t(lang, 'map.stationLoading'))}</div>`;
  } else if (stationInfo) {
    const platChips =
      stationInfo.platforms.length > 0
        ? stationInfo.platforms
            .slice(0, 8)
            .map(
              (p) =>
                `<span style="display:inline-block;padding:1px 6px;border-radius:4px;background:#e0f2fe;color:#0369a1;font-weight:800;font-size:10.5px;margin:0 3px 3px 0;">${escapeHtml(p.ref)}</span>`,
            )
            .join('') +
          (stationInfo.platforms.length > 8
            ? `<span style="font-size:10px;color:#64748b;">+${stationInfo.platforms.length - 8}</span>`
            : '')
        : `<span style="font-size:11px;color:#64748b;">${escapeHtml(t(lang, 'map.stationNoPlatforms'))}</span>`;

    const lineChips =
      stationInfo.lines.length > 0
        ? stationInfo.lines
            .slice(0, 4)
            .map((ln) => {
              const dotColor = ln.colour && /^#?[0-9a-f]{3,6}$/i.test(ln.colour)
                ? ln.colour.startsWith('#')
                  ? ln.colour
                  : `#${ln.colour}`
                : '#0b5cab';
              return `<span style="display:inline-flex;align-items:center;gap:3px;padding:1px 6px;border-radius:999px;background:#f1f5f9;color:#0f172a;font-weight:700;font-size:10.5px;margin:0 3px 3px 0;"><span style="width:7px;height:7px;border-radius:999px;background:${escapeHtml(dotColor)};display:inline-block;"></span>${escapeHtml(ln.name)}</span>`;
            })
            .join('')
        : '';

    bodyHtml = `
      ${lineChips ? `<div style="margin:4px 0;">${lineChips}</div>` : ''}
      <div style="margin:4px 0;">
        <div style="font-size:10px;font-weight:700;color:#475569;margin-bottom:2px;">${escapeHtml(t(lang, 'map.stationPlatformsLabel'))}</div>
        <div>${platChips}</div>
      </div>
    `;
  }

  return `
    <div>
      <div class="jp-popup-title">${escapeHtml(poi.name)}</div>
      <div class="jp-popup-sub">${escapeHtml(metaParts.join(' · ') || 'RAILWAY STATION')}</div>
      ${bodyHtml}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:5px;">
        <a href="${escapeHtml(links.yahooTransit)}" target="_blank" rel="noopener" style="font-size:11px;color:#0d9468;font-weight:700;text-decoration:none;">Yahoo! ${escapeHtml(t(lang, 'map.timetableShort'))} ↗</a>
        <a href="${escapeHtml(links.navitime)}" target="_blank" rel="noopener" style="font-size:11px;color:#0b5cab;font-weight:700;text-decoration:none;">NAVITIME ↗</a>
        <a href="${escapeHtml(links.googleMaps)}" target="_blank" rel="noopener" style="font-size:11px;color:#475569;font-weight:700;text-decoration:none;">Google Maps ↗</a>
      </div>
      <div class="jp-popup-detail-footer">
        <span style="font-size:10px;color:#64748b;">OSM Real Data</span>
        <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
      </div>
    </div>
  `;
}

export default function JapanMapCanvas({
  lang,
  trip,
  activeDayIndex,
  selectedStopId,
  focusTarget,
  gourmetList,
  ratesFromHkd,
  pickMode,
  onPickCoords,
  onCancelPick,
  onSelectStop,
  onOpenDetail,
  showGlobalAirports = false,
  onToggleGlobalAirports,
  showAdsbRadar = false,
  onToggleAdsbRadar,
  adsbRefreshNonce = 0,
  onAdsbStatusChange,
  showFlightArcs = true,
  onToggleFlightArcs,
  previewFlightArc = null,
  globeMode = false,
  onToggleGlobeMode,
  showVisitedCountries = false,
  onToggleVisitedCountries,
  visitedCountryCodes = [],
  plannedCountryCodes = [],
  replayActive = false,
  onToggleReplay,
  onNotify,
  nationwideRailToggles,
  onToggleNationwideRailLayer,
  onSetAllNationwideRailLayers,
  selectedRailHighlight,
  realRoutesByLegKey = {},
  onVisibleDayIndicesChange,
  onOpenRailTab,
  isVisible = true,
}) {
  const replayWaypoints = useMemo(() => buildTripReplayWaypoints(trip), [trip]);
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const maplibreglRef = useRef(null);
  const styleReadyRef = useRef(false);
  const fallbackAttemptedRef = useRef(false);
  const activePopupRef = useRef(null);

  const stopMarkersRef = useRef([]);
  const stopMetaByIdRef = useRef(new Map());
  const gourmetMarkersRef = useRef([]);
  const photoMarkersRef = useRef([]);
  const airportMarkersRef = useRef([]);
  const airportStoreRef = useRef(null);
  const showGlobalAirportsRef = useRef(showGlobalAirports);
  showGlobalAirportsRef.current = showGlobalAirports;
  const adsbMarkersRef = useRef([]);
  const adsbControllerRef = useRef(null);
  const showAdsbRadarRef = useRef(showAdsbRadar);
  showAdsbRadarRef.current = showAdsbRadar;
  const onAdsbStatusChangeRef = useRef(onAdsbStatusChange);
  onAdsbStatusChangeRef.current = onAdsbStatusChange;
  const flightArcsFcRef = useRef(EMPTY_FC);
  const worldCountriesFcRef = useRef(null);
  const visitedCountriesFcRef = useRef(EMPTY_FC);
  const globeModeRef = useRef(globeMode);
  globeModeRef.current = globeMode;
  const railDotMarkersRef = useRef([]);
  const railLabelMarkersRef = useRef([]);
  const osmMarkersRef = useRef(createOsmCategoryMap(() => []));
  const osmControllersRef = useRef({});
  const detailRegistryRef = useRef(new Map());
  const pendingViewportRef = useRef(null);
  const userLocationFcRef = useRef(EMPTY_FC);

  const onOpenDetailRef = useRef(onOpenDetail);
  const onSelectStopRef = useRef(onSelectStop);
  const onVisibleDayIndicesChangeRef = useRef(onVisibleDayIndicesChange);
  const pickModeRef = useRef(pickMode);
  const onPickCoordsRef = useRef(onPickCoords);
  const measureModeRef = useRef(false);
  const langRef = useRef(lang);
  const basemapRef = useRef('openfreemap');

  onOpenDetailRef.current = onOpenDetail;
  onSelectStopRef.current = onSelectStop;
  onVisibleDayIndicesChangeRef.current = onVisibleDayIndicesChange;
  pickModeRef.current = pickMode;
  onPickCoordsRef.current = onPickCoords;
  langRef.current = lang;

  const [mapReady, setMapReady] = useState(false);
  const [mapNonce, setMapNonce] = useState(0);
  const [webglError, setWebglError] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [basemap, setBasemap] = useState('openfreemap');
  const [view3d, setView3d] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [visibleDayIds, setVisibleDayIds] = useState({});
  const [showGourmet, setShowGourmet] = useState(false);
  const [showPhotos, setShowPhotos] = useState(true);
  const [airportVisibleCount, setAirportVisibleCount] = useState(null);
  const [adsbVisibleCount, setAdsbVisibleCount] = useState(null);
  const [clusterPois, setClusterPois] = useState(true);
  const clusterPoisRef = useRef(true);
  clusterPoisRef.current = clusterPois;
  basemapRef.current = basemap;

  const [railDataset, setRailDataset] = useState(null);
  const [railStationsDataset, setRailStationsDataset] = useState(null);
  const [loadingNationwideRail, setLoadingNationwideRail] = useState(false);
  const [osmToggles, setOsmToggles] = useState(() => createOsmCategoryMap(false));
  const [osmLoadingMap, setOsmLoadingMap] = useState(() => createOsmCategoryMap(false));
  const [osmCountMap, setOsmCountMap] = useState(() => createOsmCategoryMap(null));
  const [osmErrorMap, setOsmErrorMap] = useState(() => createOsmCategoryMap(false));
  const [zoomWarning, setZoomWarning] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState([]);
  const [geoMessage, setGeoMessage] = useState('');

  const osmTogglesRef = useRef(osmToggles);
  osmTogglesRef.current = osmToggles;
  const prevOsmTogglesRef = useRef(createOsmCategoryMap(false));
  measureModeRef.current = measureMode;
  const refreshSingleOsmCategoryRef = useRef(null);
  const renderRailStationLabelsRef = useRef(null);
  const syncAllVectorSourcesRef = useRef(() => {});

  const anyNationwideRailOn = Object.values(nationwideRailToggles || {}).some(Boolean);
  const isAnyOsmLoading = Object.values(osmLoadingMap).some(Boolean);

  // Sync visibleDayIds when user switches left Day filter tab
  useEffect(() => {
    const days = trip?.days || [];
    if (!days.length) return;
    if (activeDayIndex >= 0 && days[activeDayIndex]) {
      const next = {};
      days.forEach((d, idx) => {
        next[d.id] = idx === activeDayIndex;
      });
      setVisibleDayIds(next);
    } else {
      const next = {};
      days.forEach((d) => {
        next[d.id] = true;
      });
      setVisibleDayIds(next);
    }
  }, [trip?.id, activeDayIndex]);

  // Notify parent App which day indices are currently visible so auto-routing covers them
  useEffect(() => {
    const days = trip?.days || [];
    if (!days.length) return;
    const indices = [];
    days.forEach((d, idx) => {
      if (visibleDayIds[d.id] !== false) indices.push(idx);
    });
    onVisibleDayIndicesChangeRef.current?.(indices);
  }, [trip?.id, trip?.days?.length, visibleDayIds]);

  const openDetailPopup = useCallback(
    (lngLat, html, detailKey = '', isStationPoi = false, poiObj = null) => {
      const map = mapRef.current;
      const maplibregl = maplibreglRef.current;
      if (!map || !maplibregl) return;

      if (activePopupRef.current) {
        try {
          activePopupRef.current.remove();
        } catch {
          // Ignore
        }
      }

      const popup = new maplibregl.Popup({
        maxWidth: '280px',
        offset: 16,
        closeButton: true,
        closeOnClick: true,
      })
        .setLngLat(lngLat)
        .setHTML(html)
        .addTo(map);
      activePopupRef.current = popup;

      const bindDetailBtn = () => {
        const el = popup.getElement();
        if (!el || !detailKey) return;
        const btn = el.querySelector('.jp-popup-detail-btn');
        if (!btn) return;
        btn.onclick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const payload = detailRegistryRef.current.get(detailKey);
          if (payload) {
            onOpenDetailRef.current?.(payload);
          }
        };
      };
      bindDetailBtn();

      if (isStationPoi && poiObj) {
        const payload = detailRegistryRef.current.get(detailKey);
        if (payload && !payload.stationInfo) {
          fetchStationPlatformsAndLines(poiObj).then((info) => {
            const updated = { ...payload, stationInfo: info };
            detailRegistryRef.current.set(detailKey, updated);
            if (activePopupRef.current === popup && popup.isOpen()) {
              popup.setHTML(buildStationPopupHtml(poiObj, detailKey, langRef.current, info, false));
              bindDetailBtn();
            }
          });
        }
      }
    },
    [],
  );

  const safeFlyTo = useCallback((lat, lng, zoom = 15, options = {}) => {
    const map = mapRef.current;
    const container = containerRef.current;
    if (!map || !container || !isValidLatLng(lat, lng)) return;
    const nLat = Number(lat);
    const nLng = Number(lng);
    const nZoom = Number.isFinite(Number(zoom)) ? Number(zoom) : 15;

    if (container.clientWidth < 40 || container.clientHeight < 40) {
      pendingViewportRef.current = { type: 'flyTo', lat: nLat, lng: nLng, zoom: nZoom, options };
      return;
    }

    pendingViewportRef.current = null;
    try {
      const durationMs =
        options.animate === false
          ? 0
          : Math.round((Number.isFinite(options.duration) ? options.duration : 0.5) * 1000);
      map.flyTo({ center: [nLng, nLat], zoom: nZoom, duration: durationMs });
    } catch {
      try {
        map.jumpTo({ center: [nLng, nLat], zoom: nZoom });
      } catch {
        // Ignore fallback error
      }
    }
  }, []);

  const safeFitBounds = useCallback(
    (rawPoints, options = {}) => {
      const map = mapRef.current;
      const maplibregl = maplibreglRef.current;
      const container = containerRef.current;
      if (!map || !maplibregl || !container) return;

      const validPts = (rawPoints || [])
        .map((pt) => (Array.isArray(pt) ? [Number(pt[0]), Number(pt[1])] : null))
        .filter((pt) => pt && isValidLatLng(pt[0], pt[1]));
      if (validPts.length === 0) return;

      if (container.clientWidth < 40 || container.clientHeight < 40) {
        pendingViewportRef.current = { type: 'bounds', points: validPts, options };
        return;
      }

      pendingViewportRef.current = null;
      if (validPts.length === 1) {
        safeFlyTo(validPts[0][0], validPts[0][1], options.maxZoom || 14, {
          duration: 0.45,
          animate: options.animate,
        });
        return;
      }

      try {
        const bounds = new maplibregl.LngLatBounds();
        validPts.forEach(([la, ln]) => bounds.extend([ln, la]));
        const pad = Array.isArray(options.padding)
          ? { top: options.padding[0], bottom: options.padding[0], left: options.padding[1], right: options.padding[1] }
          : typeof options.padding === 'number'
            ? options.padding
            : 46;
        map.fitBounds(bounds, {
          padding: pad,
          maxZoom: options.maxZoom || 14,
          duration: options.animate === false ? 0 : 500,
        });
      } catch {
        safeFlyTo(validPts[0][0], validPts[0][1], options.maxZoom || 13, { animate: false });
      }
    },
    [safeFlyTo],
  );

  const applyGlobeCamera = useCallback((map, animate = true) => {
    if (!map) return;
    const width = containerRef.current?.clientWidth || window.innerWidth || 800;
    const targetZoom = width < 520 ? 1.15 : 2.1;
    const targetPitch = width < 520 ? 8 : 18;
    try {
      if (map.getZoom() > targetZoom + 0.8) {
        if (animate) {
          map.easeTo({ zoom: targetZoom, pitch: targetPitch, bearing: 0, duration: 750 });
        } else {
          map.jumpTo({ zoom: targetZoom, pitch: targetPitch, bearing: 0 });
        }
      }
    } catch {
      // Ignore camera race
    }
  }, []);

  const flushPendingViewport = useCallback(() => {
    const map = mapRef.current;
    const container = containerRef.current;
    const pending = pendingViewportRef.current;
    if (!map || !container || !pending) return;
    if (container.clientWidth < 120 || container.clientHeight < 120) return;
    try {
      map.resize();
    } catch {
      // Ignore
    }
    pendingViewportRef.current = null;
    if (pending.type === 'globe' || globeModeRef.current) {
      applyGlobeCamera(map, false);
    } else if (pending.type === 'bounds') {
      safeFitBounds(pending.points, { ...pending.options, animate: false });
    } else if (pending.type === 'flyTo') {
      safeFlyTo(pending.lat, pending.lng, pending.zoom, { ...pending.options, duration: 0.45 });
    }
  }, [applyGlobeCamera, safeFitBounds, safeFlyTo]);

  const flushPendingViewportRef = useRef(flushPendingViewport);
  flushPendingViewportRef.current = flushPendingViewport;

  // Initialize MapLibre GL JS engine (single engine, lazy loaded)
  useEffect(() => {
    if (!containerRef.current) return undefined;
    if (!isWebglSupported()) {
      setWebglError(true);
      return undefined;
    }

    let cancelled = false;
    let map = null;
    let ro = null;
    let canvasEl = null;
    let onContextLost = null;
    let onContextRestored = null;

    setWebglError(false);
    setWebglLost(false);
    styleReadyRef.current = false;
    fallbackAttemptedRef.current = false;

    loadMapLibre()
      .then((maplibregl) => {
        if (cancelled || !containerRef.current) return;
        maplibreglRef.current = maplibregl;

        map = new maplibregl.Map({
          container: containerRef.current,
          style: getMapStyle(basemapRef.current),
          center: [139.7671, 35.6812],
          zoom: 11.5,
          pitch: 0,
          bearing: 0,
          attributionControl: true,
        });

        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

        const bindLineInteractions = () => {
          const lineLayers = [
            'jp-nationwide-rail-solid',
            'jp-nationwide-rail-shinkansen',
            'jp-flight-arcs',
            'jp-itinerary-routes-solid',
            'jp-itinerary-routes-dashed',
            'jp-imported-tracks',
          ];
          lineLayers.forEach((layerId) => {
            if (!map.getLayer(layerId)) return;
            map.on('mouseenter', layerId, () => {
              if (!pickModeRef.current && !measureModeRef.current) {
                map.getCanvas().style.cursor = 'pointer';
              }
            });
            map.on('mouseleave', layerId, () => {
              if (!pickModeRef.current && !measureModeRef.current) {
                map.getCanvas().style.cursor = '';
              }
            });
            map.on('click', layerId, (ev) => {
              if (pickModeRef.current || measureModeRef.current) return;
              const feat = ev.features?.[0];
              if (!feat) return;
              const p = feat.properties || {};
              let html = '';
              if (layerId.startsWith('jp-nationwide-rail')) {
                html = `
                  <div>
                    <div class="jp-popup-title">${escapeHtml(p.name || '')}</div>
                    <div class="jp-popup-sub">${escapeHtml(p.operator || '')} · ${escapeHtml(t(langRef.current, `rail.cat.${p.catGroup || 'jr'}`))}</div>
                    <div style="font-size:11.5px;color:#334155;">${escapeHtml(String(p.stations || 0))} ${escapeHtml(t(langRef.current, 'rail.stationsUnit'))} · ${escapeHtml(String(p.km || 0))} km</div>
                  </div>
                `;
              } else if (layerId === 'jp-imported-tracks') {
                html = `
                  <div>
                    <div class="jp-popup-title">${escapeHtml(p.name || 'Track')}</div>
                    <div class="jp-popup-sub">${escapeHtml(String(p.distanceKm || 0))} km</div>
                  </div>
                `;
              } else {
                html = `<div style="font-weight:700;font-size:12px;">${escapeHtml(p.label || '')}</div>`;
              }
              openDetailPopup(ev.lngLat, html);
            });
          });
        };

        map.on('style.load', () => {
          ensureCustomSourcesAndLayers(map);
          if (typeof map.setProjection === 'function') {
            try {
              map.setProjection({ type: globeModeRef.current ? 'globe' : 'mercator' });
            } catch {
              // Ignore styles incompatible with globe projection
            }
          }
          styleReadyRef.current = true;
          syncAllVectorSourcesRef.current?.();
          bindLineInteractions();
        });

        map.on('error', () => {
          // If OpenFreeMap remote style fails (e.g. offline/blocked), fall back once to OSM raster
          if (!styleReadyRef.current && basemapRef.current === 'openfreemap' && !fallbackAttemptedRef.current) {
            fallbackAttemptedRef.current = true;
            setBasemap('osm');
          }
        });

        map.on('click', (e) => {
          if (pickModeRef.current) {
            onPickCoordsRef.current?.({
              lat: Number(e.lngLat.lat.toFixed(6)),
              lng: Number(e.lngLat.lng.toFixed(6)),
            });
            return;
          }
          if (measureModeRef.current) {
            setMeasurePoints((prev) => [...prev, [e.lngLat.lat, e.lngLat.lng]]);
          }
        });

        canvasEl = map.getCanvas();
        onContextLost = (ev) => {
          ev.preventDefault();
          setWebglLost(true);
        };
        onContextRestored = () => {
          setWebglLost(false);
          try {
            map.resize();
            ensureCustomSourcesAndLayers(map);
            syncAllVectorSourcesRef.current?.();
          } catch {
            // Ignore
          }
        };
        canvasEl.addEventListener('webglcontextlost', onContextLost, false);
        canvasEl.addEventListener('webglcontextrestored', onContextRestored, false);

        mapRef.current = map;
        setMapReady(true);

        ro = new ResizeObserver(() => {
          if (!mapRef.current) return;
          try {
            mapRef.current.resize();
            flushPendingViewportRef.current?.();
          } catch {
            // Ignore resize race
          }
        });
        ro.observe(containerRef.current);
      })
      .catch(() => {
        if (!cancelled) setWebglError(true);
      });

    return () => {
      cancelled = true;
      setMapReady(false);
      styleReadyRef.current = false;
      if (ro) ro.disconnect();
      OSM_CATEGORIES.forEach((cat) => {
        osmControllersRef.current[cat]?.abort();
        removeMarkerList({ current: osmMarkersRef.current[cat] });
        osmMarkersRef.current[cat] = [];
      });
      adsbControllerRef.current?.abort();
      adsbControllerRef.current = null;
      removeMarkerList(stopMarkersRef);
      removeMarkerList(gourmetMarkersRef);
      removeMarkerList(photoMarkersRef);
      removeMarkerList(airportMarkersRef);
      removeMarkerList(adsbMarkersRef);
      removeMarkerList(railDotMarkersRef);
      removeMarkerList(railLabelMarkersRef);
      if (activePopupRef.current) {
        try {
          activePopupRef.current.remove();
        } catch {
          // Ignore
        }
        activePopupRef.current = null;
      }
      if (canvasEl && onContextLost) canvasEl.removeEventListener('webglcontextlost', onContextLost);
      if (canvasEl && onContextRestored) canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      if (map) {
        try {
          map.remove();
        } catch {
          // Ignore
        }
      }
      mapRef.current = null;
    };
  }, [mapNonce, openDetailPopup]);

  // Resize and flush deferred viewport when container becomes visible (mobile cold start)
  useEffect(() => {
    if (!isVisible || !mapReady || !mapRef.current) return undefined;
    const rafId = requestAnimationFrame(() => {
      try {
        mapRef.current?.resize();
      } catch {
        // Ignore
      }
      flushPendingViewport();
    });
    const id = setTimeout(() => {
      try {
        mapRef.current?.resize();
      } catch {
        // Ignore
      }
      flushPendingViewport();
      const current = osmTogglesRef.current;
      OSM_CATEGORIES.forEach((cat) => {
        if (current[cat]) refreshSingleOsmCategoryRef.current?.(cat, true);
      });
      renderRailStationLabelsRef.current?.();
    }, 150);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(id);
    };
  }, [isVisible, mapReady, flushPendingViewport]);

  // Cursor style for Pick/Measure modes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      map.getCanvas().style.cursor = pickMode || measureMode ? 'crosshair' : '';
    } catch {
      // Ignore
    }
  }, [pickMode, measureMode, mapReady]);

  // Switch Basemap (re-adds custom GeoJSON layers automatically on style.load)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (!styleReadyRef.current && basemap === 'openfreemap') return;
    styleReadyRef.current = false;
    map.setStyle(getMapStyle(basemap));
  }, [basemap, mapReady]);

  // Helper to sync ALL GeoJSON GPU vector sources
  const syncItineraryRoutes = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const { solid, dashed } = buildItineraryRoutesGeoJson(trip, visibleDayIds, realRoutesByLegKey, {
      getDayColor,
      buildLegCacheKey,
      haversineKm,
      formatModeLabel: (m) => t(lang, `itinerary.modes.${m}`),
      realBadge: t(lang, 'routing.realBadge'),
    });
    setGeoJsonSource(map, 'jp-itinerary-routes-solid', solid);
    setGeoJsonSource(map, 'jp-itinerary-routes-dashed', dashed);
  }, [trip, visibleDayIds, realRoutesByLegKey, lang]);

  const syncNationwideRail = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const { solid, shinkansen } = buildNationwideRailGeoJson(railDataset, nationwideRailToggles);
    setGeoJsonSource(map, 'jp-nationwide-rail-solid', solid);
    setGeoJsonSource(map, 'jp-nationwide-rail-shinkansen', shinkansen);
  }, [railDataset, nationwideRailToggles]);

  const syncRailHighlight = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    setGeoJsonSource(map, 'jp-rail-highlight', buildRailHighlightGeoJson(selectedRailHighlight));
  }, [selectedRailHighlight]);

  const syncImportedTracks = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    setGeoJsonSource(map, 'jp-imported-tracks', buildImportedTracksGeoJson(trip?.importedTracks));
  }, [trip?.importedTracks]);

  const syncMeasure = useCallback(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const { line, points } = buildMeasureGeoJson(measurePoints);
    setGeoJsonSource(map, 'jp-measure-line', line);
    setGeoJsonSource(map, 'jp-measure-points', points);
  }, [measurePoints]);

  syncAllVectorSourcesRef.current = () => {
    setGeoJsonSource(mapRef.current, 'jp-visited-countries', visitedCountriesFcRef.current);
    syncNationwideRail();
    syncImportedTracks();
    setGeoJsonSource(mapRef.current, 'jp-flight-arcs', flightArcsFcRef.current);
    syncItineraryRoutes();
    syncRailHighlight();
    syncMeasure();
    setGeoJsonSource(mapRef.current, 'jp-user-location', userLocationFcRef.current);
  };

  useEffect(() => {
    syncItineraryRoutes();
  }, [syncItineraryRoutes, mapReady]);

  useEffect(() => {
    syncNationwideRail();
  }, [syncNationwideRail, mapReady]);

  useEffect(() => {
    syncRailHighlight();
  }, [syncRailHighlight, mapReady]);

  useEffect(() => {
    syncImportedTracks();
  }, [syncImportedTracks, mapReady]);

  useEffect(() => {
    syncMeasure();
  }, [syncMeasure, mapReady]);

  // Toggle native MapLibre GL JS 3D Globe vs Mercator projection
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (typeof map.setProjection === 'function') {
      try {
        map.setProjection({ type: globeMode ? 'globe' : 'mercator' });
      } catch {
        // Ignore projection switch errors while style is loading
      }
    }
    if (globeMode) {
      const container = containerRef.current;
      if (!container || container.clientWidth < 120 || container.clientHeight < 120) {
        pendingViewportRef.current = { type: 'globe' };
      } else {
        pendingViewportRef.current = null;
        applyGlobeCamera(map, true);
      }
    }
  }, [globeMode, mapReady, applyGlobeCamera]);

  // Lazy-load 181-country Natural Earth 110m GeoJSON & sync visited/planned choropleth layer
  useEffect(() => {
    if (!mapReady) return undefined;
    let active = true;

    const applyVisited = (fc) => {
      if (!active) return;
      visitedCountriesFcRef.current = fc;
      if (styleReadyRef.current) {
        setGeoJsonSource(mapRef.current, 'jp-visited-countries', fc);
      }
    };

    const enabled = Boolean(showVisitedCountries || globeMode);
    if (!enabled || (visitedCountryCodes.length === 0 && plannedCountryCodes.length === 0)) {
      applyVisited(EMPTY_FC);
      return () => {
        active = false;
      };
    }

    const renderWith = (worldFc) => {
      applyVisited(buildVisitedCountriesGeoJson(worldFc, visitedCountryCodes, plannedCountryCodes));
    };

    if (worldCountriesFcRef.current) {
      renderWith(worldCountriesFcRef.current);
      return () => {
        active = false;
      };
    }

    loadWorldCountriesGeoJson()
      .then((worldFc) => {
        if (!active || !worldFc) return;
        worldCountriesFcRef.current = worldFc;
        renderWith(worldFc);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [showVisitedCountries, globeMode, visitedCountryCodes, plannedCountryCodes, mapReady]);

  // Sync Great-Circle Flight Arcs (trip.flights + live adsbdb preview route)
  useEffect(() => {
    if (!mapReady) return undefined;
    let active = true;

    const applyArcs = (fc) => {
      if (!active) return;
      flightArcsFcRef.current = fc;
      if (styleReadyRef.current) {
        setGeoJsonSource(mapRef.current, 'jp-flight-arcs', fc);
      }
    };

    if (!showFlightArcs) {
      applyArcs(EMPTY_FC);
      return () => {
        active = false;
      };
    }

    const flights = trip?.flights || [];
    const flightPairs = flights
      .map((fl) => ({
        fl,
        fromIata: extractAirportIata(fl.from),
        toIata: extractAirportIata(fl.to),
      }))
      .filter((p) => p.fromIata && p.toIata && p.fromIata !== p.toIata);

    const buildAndSet = (store) => {
      const arcs = [];
      if (
        previewFlightArc &&
        isValidLatLng(previewFlightArc.fromLat, previewFlightArc.fromLng) &&
        isValidLatLng(previewFlightArc.toLat, previewFlightArc.toLng)
      ) {
        arcs.push(previewFlightArc);
      }
      if (store) {
        flightPairs.forEach(({ fl, fromIata, toIata }) => {
          const fromAp = getAirportByCode(fromIata, store);
          const toAp = getAirportByCode(toIata, store);
          if (!fromAp || !toAp) return;
          const distKm = Math.round(haversineKm([fromAp.lat, fromAp.lng], [toAp.lat, toAp.lng]));
          arcs.push({
            id: fl.id || `${fromIata}_${toIata}`,
            label: `✈ ${fl.flightNo || ''}: ${fromAp.iata} → ${toAp.iata} (${distKm.toLocaleString()} km)`.trim(),
            fromLat: fromAp.lat,
            fromLng: fromAp.lng,
            toLat: toAp.lat,
            toLng: toAp.lng,
            color: '#0284c7',
            isPreview: false,
          });
        });
      }
      applyArcs(arcs.length ? buildFlightArcsGeoJson(arcs) : EMPTY_FC);
    };

    if (flightPairs.length === 0) {
      buildAndSet(null);
      return () => {
        active = false;
      };
    }

    if (airportStoreRef.current) {
      buildAndSet(airportStoreRef.current);
      return () => {
        active = false;
      };
    }

    loadGlobalAirports()
      .then((store) => {
        if (!active) return;
        airportStoreRef.current = store;
        buildAndSet(store);
      })
      .catch(() => {
        buildAndSet(null);
      });

    return () => {
      active = false;
    };
  }, [showFlightArcs, trip?.flights, previewFlightArc, mapReady]);

  // Fit bounds when trip / visibleDayIds changes
  useEffect(() => {
    if (!mapReady) return;
    const boundsPoints = [];
    (trip?.days || []).forEach((day) => {
      if (visibleDayIds[day.id] === false) return;
      (day.stops || []).forEach((s) => {
        if (isValidLatLng(s?.lat, s?.lng)) {
          boundsPoints.push([Number(s.lat), Number(s.lng)]);
        }
      });
    });
    if (boundsPoints.length && !focusTarget && !selectedRailHighlight) {
      safeFitBounds(boundsPoints, { padding: [46, 46], maxZoom: 14, animate: true });
    }
  }, [trip?.id, visibleDayIds, mapReady, safeFitBounds]);

  // Render numbered itinerary SVG stop markers (zIndex 35, selected 60)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreglRef.current;
    if (!map || !maplibregl || !mapReady) return;

    removeMarkerList(stopMarkersRef);
    stopMetaByIdRef.current.clear();

    const days = trip?.days || [];
    days.forEach((day, dIdx) => {
      if (visibleDayIds[day.id] === false) return;
      const color = getDayColor(dIdx);
      const stops = (day.stops || []).filter((s) => isValidLatLng(s?.lat, s?.lng));

      stops.forEach((stop, sIdx) => {
        const lat = Number(stop.lat);
        const lng = Number(stop.lng);
        const isSelected = stop.id === selectedStopId;
        const html = buildNumberedStopPinHtml({
          dayNumber: dIdx + 1,
          order: sIdx + 1,
          category: stop.category || 'sight',
          bg: color,
          selected: isSelected,
        });
        const el = createMarkerElement(html, 58, 28, isSelected ? 60 : 35);

        const detailKey = `stop_${stop.id}`;
        detailRegistryRef.current.set(detailKey, {
          kind: 'stop',
          dayIndex: dIdx,
          stopIndex: sIdx,
          stop,
        });

        const estHkd = stop.estJpy
          ? ` · ${formatMoney(stop.estJpy / (ratesFromHkd?.JPY || 19.65), 'HKD')}`
          : '';
        const popupNoteLines = parseFormattedNoteLines(stop.notes).slice(0, 2);
        const popupHighlightLines = parseFormattedNoteLines(stop.highlights).slice(0, 1);
        const popupNotesHtml = popupNoteLines.length
          ? `<div style="font-size:11.5px;color:#334155;display:flex;flex-direction:column;gap:2px;">${popupNoteLines.map((ln) => `<div>${escapeHtml(ln.text)}</div>`).join('')}</div>`
          : '';
        const popupHighlightHtml = popupHighlightLines.length
          ? `<div style="font-size:11px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:5px;padding:3px 6px;margin-top:4px;">${escapeHtml(popupHighlightLines[0].raw.startsWith('📸') ? popupHighlightLines[0].raw : `📸 ${popupHighlightLines[0].raw}`)}</div>`
          : '';
        const popupHtml = `
          <div>
            <div class="jp-popup-title">${escapeHtml(stop.name)}</div>
            <div class="jp-popup-sub">Day ${dIdx + 1} #${sIdx + 1} · ${escapeHtml(stop.time || '--:--')} · ${escapeHtml(t(lang, `itinerary.cat.${stop.category || 'sight'}`))}${escapeHtml(estHkd)}</div>
            ${popupNotesHtml}
            ${popupHighlightHtml}
            <div class="jp-popup-detail-footer">
              <a href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}" target="_blank" rel="noopener" style="font-size:11px;color:#0b5cab;font-weight:700;text-decoration:none;">Google Maps ↗</a>
              <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
            </div>
          </div>
        `;

        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (pickModeRef.current || measureModeRef.current) return;
          onSelectStopRef.current?.(stop.id);
          openDetailPopup([lng, lat], popupHtml, detailKey);
        });

        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([lng, lat])
          .addTo(map);
        stopMarkersRef.current.push(marker);
        stopMetaByIdRef.current.set(stop.id, {
          el,
          dayNumber: dIdx + 1,
          order: sIdx + 1,
          category: stop.category || 'sight',
          bg: color,
        });
      });
    });
  }, [trip, visibleDayIds, lang, ratesFromHkd, mapReady, openDetailPopup]);

  // Update selected stop pulse ring in-place without destroying markers or popups
  useEffect(() => {
    stopMetaByIdRef.current.forEach((meta, id) => {
      const isSel = id === selectedStopId;
      meta.el.innerHTML = buildNumberedStopPinHtml({
        dayNumber: meta.dayNumber,
        order: meta.order,
        category: meta.category,
        bg: meta.bg,
        selected: isSel,
      });
      meta.el.style.zIndex = String(isSel ? 60 : 35);
    });
  }, [selectedStopId]);

  // Fly or fit bounds to explicit focusTarget
  useEffect(() => {
    if (!mapReady || !focusTarget) return;
    if (Array.isArray(focusTarget.bounds) && focusTarget.bounds.length >= 2) {
      safeFitBounds(focusTarget.bounds, { padding: 60, maxZoom: 12, animate: true });
      return;
    }
    if (isValidLatLng(focusTarget.lat, focusTarget.lng)) {
      safeFlyTo(focusTarget.lat, focusTarget.lng, focusTarget.zoom || 15, { duration: 0.6 });
    }
  }, [focusTarget, mapReady, safeFlyTo, safeFitBounds]);

  // Lazy-load nationwide Japan railway geometries & stations on first enable
  useEffect(() => {
    if (!anyNationwideRailOn || (railDataset && railStationsDataset) || loadingNationwideRail) return;
    let active = true;
    setLoadingNationwideRail(true);
    Promise.all([
      railDataset ? Promise.resolve(railDataset) : loadNationwideRailways(),
      railStationsDataset ? Promise.resolve(railStationsDataset) : loadNationwideStations(),
    ])
      .then(([rw, st]) => {
        if (!active) return;
        if (rw) setRailDataset(rw);
        if (st) setRailStationsDataset(st);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingNationwideRail(false);
      });
    return () => {
      active = false;
    };
  }, [anyNationwideRailOn, railDataset, railStationsDataset, loadingNationwideRail]);

  // Fit bounds when highlighted rail line / limited express changes
  useEffect(() => {
    if (!mapReady || !selectedRailHighlight) return;
    const boundsPts = [];
    (selectedRailHighlight.segments || []).forEach((seg) => {
      (seg || []).forEach((pt) => {
        if (Array.isArray(pt) && isValidLatLng(pt[0], pt[1])) {
          boundsPts.push([Number(pt[0]), Number(pt[1])]);
        }
      });
    });
    (selectedRailHighlight.stops || []).forEach((st) => {
      if (isValidLatLng(st?.lat, st?.lng)) {
        boundsPts.push([Number(st.lat), Number(st.lng)]);
      }
    });
    if (selectedRailHighlight.bb && selectedRailHighlight.bb.length === 4) {
      const [s, w, n, e] = selectedRailHighlight.bb;
      safeFitBounds(
        [
          [s, w],
          [n, e],
        ],
        { padding: [46, 46], maxZoom: 13, animate: true },
      );
    } else if (boundsPts.length >= 2) {
      safeFitBounds(boundsPts, { padding: [46, 46], maxZoom: 13, animate: true });
    }
  }, [selectedRailHighlight, mapReady, safeFitBounds]);

  // High-Z Rail Station Dots (zIndex 28) & Anti-Collision Labels (zIndex 30) using map.project()
  const renderRailStationLabels = useCallback(() => {
    const map = mapRef.current;
    const maplibregl = maplibreglRef.current;
    const container = containerRef.current;
    if (!map || !maplibregl || !container) return;

    removeMarkerList(railDotMarkersRef);
    removeMarkerList(railLabelMarkersRef);

    if (container.clientWidth < 60 || container.clientHeight < 60) return;

    const hlStops = selectedRailHighlight?.stops || [];
    const hasNetLayers = anyNationwideRailOn && Boolean(railStationsDataset?.stations?.length);
    if (!hlStops.length && !hasNetLayers) return;

    const zoom = map.getZoom();
    const b = map.getBounds();
    const latPad = (b.getNorth() - b.getSouth()) * 0.12;
    const lngPad = (b.getEast() - b.getWest()) * 0.12;
    const inPaddedView = (lat, lng) =>
      lat >= b.getSouth() - latPad &&
      lat <= b.getNorth() + latPad &&
      lng >= b.getWest() - lngPad &&
      lng <= b.getEast() + lngPad;

    const placedBoxes = [];
    const seenStationKeys = new Set();

    const openStationDetail = (st, fallbackOp = '', fallbackNet = '') => {
      onOpenDetailRef.current?.({
        kind: 'osm',
        poi: {
          id: st.id || `rail_st_${st.name}_${st.lat}`,
          category: 'station',
          name: st.name,
          jpName: st.jpName || st.name,
          enName: st.enName || '',
          operator: st.operator || fallbackOp,
          network: st.network || (Array.isArray(st.lines) ? st.lines.slice(0, 3).join(' · ') : fallbackNet),
          lat: Number(st.lat),
          lng: Number(st.lng),
          stationRef: '',
        },
      });
    };

    const tryReserveBox = (px, py, text, isHighlighted) => {
      const charW = isHighlighted ? 11.2 : 10;
      const latinW = isHighlighted ? 6.8 : 6.2;
      let width = 14;
      for (const ch of String(text || '')) {
        width += ch.charCodeAt(0) > 255 ? charW : latinW;
      }
      width = Math.max(30, Math.ceil(width));
      const height = isHighlighted ? 21 : 18;
      const pad = 3;
      const box = {
        x1: px - width / 2 - pad,
        x2: px + width / 2 + pad,
        y1: py - height - 7 - pad,
        y2: py - 5 + pad,
      };
      for (const other of placedBoxes) {
        if (!(box.x2 < other.x1 || box.x1 > other.x2 || box.y2 < other.y1 || box.y1 > other.y2)) {
          return false;
        }
      }
      placedBoxes.push(box);
      return true;
    };

    const addStationDot = (lat, lng, color, radius, onClickFn) => {
      const sz = Math.round(radius * 2 + 5);
      const html = `<div style="width:${sz}px;height:${sz}px;border-radius:999px;background:#ffffff;border:2.2px solid ${escapeHtml(color)};box-sizing:border-box;"></div>`;
      const el = createMarkerElement(html, sz, sz, 28);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClickFn();
      });
      railDotMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([lng, lat]).addTo(map),
      );
    };

    const addStationLabel = (lat, lng, name, color, isHighlighted, onClickFn) => {
      const cls = isHighlighted ? 'jp-rail-st-label jp-rail-st-label--hl' : 'jp-rail-st-label jp-rail-st-label--net';
      const el = document.createElement('div');
      el.className = 'jp-rail-st-label-wrap';
      el.style.zIndex = String(isHighlighted ? 32 : 30);
      el.style.cursor = 'pointer';
      el.innerHTML = `<div class="${cls}" style="--st-col:${escapeHtml(color)}">${escapeHtml(name)}</div>`;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClickFn();
      });
      railLabelMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -7] })
          .setLngLat([lng, lat])
          .addTo(map),
      );
    };

    // Priority 1: Highlighted express / shinkansen / selected line stations
    if (hlStops.length > 0) {
      const hlColor = selectedRailHighlight?.color || '#0b5cab';
      const hlName = selectedRailHighlight?.name || '';
      const hlOp = selectedRailHighlight?.operator || '';
      const prioritized = hlStops
        .filter((st) => isValidLatLng(st?.lat, st?.lng))
        .map((st, idx, arr) => ({
          st,
          priority:
            idx === 0 || idx === arr.length - 1
              ? 3
              : (Array.isArray(st.lines) ? st.lines.length : 1) >= 3
                ? 2
                : 1,
        }))
        .sort((a, b2) => b2.priority - a.priority);

      prioritized.forEach(({ st }) => {
        const lat = Number(st.lat);
        const lng = Number(st.lng);
        seenStationKeys.add(`${st.name}_${lat.toFixed(3)}_${lng.toFixed(3)}`);
        addStationDot(lat, lng, hlColor, 4.5, () => openStationDetail(st, hlOp, hlName));
        if (!inPaddedView(lat, lng)) return;
        const pt = map.project([lng, lat]);
        if (tryReserveBox(pt.x, pt.y, st.name, true)) {
          addStationLabel(lat, lng, st.name, hlColor, true, () => openStationDetail(st, hlOp, hlName));
        }
      });
    }

    // Priority 2: Enabled nationwide rail stations (zoom-gated + viewport-culled)
    if (hasNetLayers) {
      const catColorMap = Object.fromEntries(RAIL_CATEGORIES.map((c) => [c.id, c.color]));
      const candidates = [];
      for (const st of railStationsDataset.stations) {
        if (!isValidLatLng(st.lat, st.lng)) continue;
        const isShinkansenSt =
          st.catGroup === 'shinkansen' || (st.lines || []).some((ln) => /新幹線/.test(ln));
        const catEnabled =
          Boolean(nationwideRailToggles?.[st.catGroup]) ||
          (isShinkansenSt && Boolean(nationwideRailToggles?.shinkansen));
        if (!catEnabled) continue;
        if (!inPaddedView(st.lat, st.lng)) continue;

        const lineCount = st.lines?.length || 1;
        if (zoom < 10 && !isShinkansenSt && lineCount < 4) continue;
        if (zoom >= 10 && zoom < 12 && !isShinkansenSt && lineCount < 2) continue;

        const key = `${st.name}_${st.lat.toFixed(3)}_${st.lng.toFixed(3)}`;
        if (seenStationKeys.has(key)) continue;

        candidates.push({
          st,
          isShinkansenSt,
          score: (isShinkansenSt ? 100 : 0) + lineCount * 5,
        });
      }

      candidates.sort((a, b2) => b2.score - a.score);
      const maxLabels = zoom >= 13 ? 110 : zoom >= 11 ? 70 : 42;
      let renderedLabels = 0;

      for (const { st, isShinkansenSt } of candidates) {
        if (renderedLabels >= maxLabels) break;
        const pt = map.project([st.lng, st.lat]);
        const stColor =
          isShinkansenSt && nationwideRailToggles?.shinkansen
            ? catColorMap.shinkansen
            : catColorMap[st.catGroup] || '#334155';

        if (tryReserveBox(pt.x, pt.y, st.name, false)) {
          renderedLabels += 1;
          addStationDot(st.lat, st.lng, stColor, isShinkansenSt ? 4 : 3, () => openStationDetail(st));
          addStationLabel(st.lat, st.lng, st.name, stColor, false, () => openStationDetail(st));
        }
      }
    }
  }, [selectedRailHighlight, anyNationwideRailOn, nationwideRailToggles, railStationsDataset]);

  renderRailStationLabelsRef.current = renderRailStationLabels;

  useEffect(() => {
    if (!mapReady) return undefined;
    renderRailStationLabels();
    const map = mapRef.current;
    if (!map) return undefined;
    const onViewportChange = () => renderRailStationLabels();
    map.on('moveend', onViewportChange);
    map.on('zoomend', onViewportChange);
    return () => {
      map.off('moveend', onViewportChange);
      map.off('zoomend', onViewportChange);
    };
  }, [renderRailStationLabels, isVisible, mapReady]);

  // Render Curated Gourmet Overlay (zIndex 22)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreglRef.current;
    if (!map || !maplibregl || !mapReady) return;

    removeMarkerList(gourmetMarkersRef);
    if (!showGourmet) return;

    (gourmetList || []).forEach((item) => {
      if (!isValidLatLng(item.lat, item.lng)) return;
      const name = pickLocalized(item.name, lang) || item.jpName || '';
      const shortName = Array.from(name.trim()).slice(0, 8).join('') + (Array.from(name.trim()).length > 8 ? '…' : '');
      const links = buildGourmetLinks(item);
      const detailKey = `gourmet_${item.id}`;
      detailRegistryRef.current.set(detailKey, { kind: 'gourmet', item });

      const needRes = Boolean(item.reservation);
      const resBg = needRes ? '#dc2626' : '#059669';
      const resLabel = needRes
        ? t(lang, 'map.gourmetResShort')
        : t(lang, 'map.gourmetWalkInShort');
      const resFullLabel = needRes
        ? t(lang, 'gourmet.reservationReq')
        : t(lang, 'gourmet.walkInOk');
      const pinBg = needRes ? '#b91c1c' : item.hyakumeiten ? '#c2410c' : '#d97706';
      const scoreText = item.tabelogScore ? `★${item.tabelogScore.toFixed(2)}` : '';

      const html = `<div class="jp-pin-hit" style="display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;">
        <div style="display:inline-flex;flex-direction:column;align-items:center;gap:1px;background:${pinBg};color:#ffffff;padding:3px 7px;border-radius:8px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.34);font-family:Inter,'Noto Sans TC','Noto Sans JP',sans-serif;white-space:nowrap;line-height:1.15;">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:-0.01em;">${escapeHtml(shortName || 'Gourmet')}</div>
          <div style="display:inline-flex;align-items:center;gap:4px;font-size:9.5px;font-weight:700;">
            ${scoreText ? `<span class="num" style="opacity:0.95;">${escapeHtml(scoreText)}</span>` : ''}
            <span style="background:${resBg};color:#ffffff;border:1px solid rgba(255,255,255,0.65);border-radius:999px;padding:0 5px;font-size:9px;font-weight:800;">${escapeHtml(resLabel)}</span>
          </div>
        </div>
      </div>`;
      const estW = Math.max(88, 36 + Array.from(shortName || 'Gourmet').length * 11);
      const el = createMarkerElement(html, estW, 38, 22);

      const popupHtml = `
        <div>
          <div class="jp-popup-title">${escapeHtml(name)}</div>
          <div style="margin:3px 0 5px;">
            <span style="display:inline-block;padding:1px 7px;border-radius:999px;background:${needRes ? '#fee2e2' : '#dcfce7'};color:${needRes ? '#b91c1c' : '#15803d'};font-size:10.5px;font-weight:800;">${escapeHtml(resFullLabel)}</span>
          </div>
          <div class="jp-popup-sub">Tabelog ★ ${item.tabelogScore?.toFixed(2) || '-'} · ¥${Number(item.priceJpy || 0).toLocaleString()} · ${escapeHtml(item.area)}</div>
          <div style="font-size:11.5px;color:#334155;">${escapeHtml(pickLocalized(item.mustOrder, lang))}</div>
          <div class="jp-popup-detail-footer">
            <a href="${escapeHtml(links.tabelog)}" target="_blank" rel="noopener" style="font-size:11px;color:#c2410c;font-weight:700;text-decoration:none;">Tabelog ↗</a>
            <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
          </div>
        </div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (pickModeRef.current || measureModeRef.current) return;
        openDetailPopup([Number(item.lng), Number(item.lat)], popupHtml, detailKey);
      });

      gourmetMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([Number(item.lng), Number(item.lat)])
          .addTo(map),
      );
    });
  }, [showGourmet, gourmetList, lang, mapReady, openDetailPopup]);

  // Render EXIF Photo GPS Footprints (zIndex 25)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreglRef.current;
    if (!map || !maplibregl || !mapReady) return;

    removeMarkerList(photoMarkersRef);
    const photos = trip?.photoFootprints || [];
    if (!showPhotos || photos.length === 0) return;

    photos.forEach((photo) => {
      if (!isValidLatLng(photo?.lat, photo?.lng)) return;
      const detailKey = `photo_${photo.id}`;
      detailRegistryRef.current.set(detailKey, { kind: 'photo', photo });

      const html = buildVectorPinHtml({ type: 'photo', bg: '#db2777', size: 26 });
      const el = createMarkerElement(html, 28, 28, 25);

      const subParts = [
        photo.dayIndex !== null && photo.dayIndex !== undefined ? `Day ${photo.dayIndex + 1}` : '',
        photo.takenAt ? photo.takenAt.replace('T', ' ').slice(0, 16) : '',
      ].filter(Boolean);

      const popupHtml = `
        <div>
          <div class="jp-popup-title">${escapeHtml(photo.name || 'Photo')}</div>
          <div class="jp-popup-sub">${escapeHtml(subParts.join(' · ') || 'EXIF GPS')}</div>
          <div class="jp-popup-detail-footer">
            <span style="font-size:10px;color:#64748b;">EXIF Local</span>
            <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
          </div>
        </div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (pickModeRef.current || measureModeRef.current) return;
        openDetailPopup([Number(photo.lng), Number(photo.lat)], popupHtml, detailKey);
      });

      photoMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([Number(photo.lng), Number(photo.lat)])
          .addTo(map),
      );
    });
  }, [showPhotos, trip?.photoFootprints, lang, mapReady, openDetailPopup]);

  // Independent per-category OSM POI fetcher & renderer (lazy supercluster below Z15)
  const refreshSingleOsmCategory = useCallback(
    async (category, enabled) => {
      const map = mapRef.current;
      const maplibregl = maplibreglRef.current;
      const container = containerRef.current;
      if (!map || !maplibregl || !container) return;

      osmControllersRef.current[category]?.abort();
      osmControllersRef.current[category] = null;

      const clearCategory = () => {
        const list = osmMarkersRef.current[category] || [];
        list.forEach((m) => {
          try {
            m.remove();
          } catch {
            // Ignore
          }
        });
        osmMarkersRef.current[category] = [];
      };

      if (!enabled) {
        clearCategory();
        setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
        setOsmCountMap((prev) => ({ ...prev, [category]: null }));
        setOsmErrorMap((prev) => ({ ...prev, [category]: false }));
        if (!Object.values(osmTogglesRef.current).some(Boolean)) {
          setZoomWarning(false);
        }
        return;
      }

      if (container.clientWidth < 40 || container.clientHeight < 40) {
        setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
        return;
      }

      const minZoom = category === 'station' ? 11 : 12;
      const currZoom = map.getZoom();
      if (currZoom < minZoom) {
        clearCategory();
        setZoomWarning(true);
        setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
        setOsmCountMap((prev) => ({ ...prev, [category]: null }));
        setOsmErrorMap((prev) => ({ ...prev, [category]: false }));
        return;
      }

      const anyNeedsZoom = OSM_CATEGORIES.some((cat) => {
        if (!osmTogglesRef.current[cat]) return false;
        return currZoom < (cat === 'station' ? 11 : 12);
      });
      setZoomWarning(anyNeedsZoom);

      const controller = new AbortController();
      osmControllersRef.current[category] = controller;
      setOsmLoadingMap((prev) => ({ ...prev, [category]: true }));
      setOsmErrorMap((prev) => ({ ...prev, [category]: false }));

      try {
        const bounds = map.getBounds();
        const { pois, failed } = await fetchOsmNearbyPoisWithStatus(category, bounds, controller.signal);
        if (controller.signal.aborted) return;

        if (failed) {
          setOsmErrorMap((prev) => ({ ...prev, [category]: true }));
          setOsmCountMap((prev) => ({ ...prev, [category]: null }));
          return;
        }

        clearCategory();
        const validPois = (pois || []).filter((poi) => isValidLatLng(poi?.lat, poi?.lng));
        const zIndex = OSM_Z_INDEX[category] || 14;
        const nextMarkers = [];

        const addSinglePoi = (poi) => {
          const spec = buildOsmPoiPinSpec(poi);
          const el = createMarkerElement(spec.html, spec.iconSize[0], spec.iconSize[1], zIndex);
          const detailKey = `osm_${poi.id}`;
          detailRegistryRef.current.set(detailKey, { kind: 'osm', poi });

          let popupHtml = '';
          if (category === 'station') {
            popupHtml = buildStationPopupHtml(poi, detailKey, langRef.current, null, true);
          } else {
            const brandBadge =
              category === 'konbini'
                ? (() => {
                    const th = getKonbiniBrandTheme(poi);
                    return `<span style="display:inline-block;padding:1px 6px;border-radius:4px;background:${th.bg};color:#fff;font-size:10px;font-weight:800;margin-right:5px;">${escapeHtml(th.label)}</span>`;
                  })()
                : '';
            popupHtml = `
              <div>
                <div class="jp-popup-title">${brandBadge}${escapeHtml(poi.name)}</div>
                <div class="jp-popup-sub">${escapeHtml(poi.brand || poi.operator || category.toUpperCase())}${poi.hours ? ` · ${escapeHtml(poi.hours)}` : ''}</div>
                <div class="jp-popup-detail-footer">
                  <a href="https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}" target="_blank" rel="noopener" style="font-size:11px;color:#0b5cab;font-weight:700;text-decoration:none;">Google Maps ↗</a>
                  <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(langRef.current, 'map.detailsBtn'))}</button>
                </div>
              </div>
            `;
          }

          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (pickModeRef.current || measureModeRef.current) return;
            openDetailPopup(
              [Number(poi.lng), Number(poi.lat)],
              popupHtml,
              detailKey,
              category === 'station',
              poi,
            );
          });

          nextMarkers.push(
            new maplibregl.Marker({ element: el, anchor: 'center' })
              .setLngLat([Number(poi.lng), Number(poi.lat)])
              .addTo(map),
          );
        };

        let didCluster = false;
        if (clusterPoisRef.current && currZoom < 15 && validPois.length >= 8) {
          const SuperclusterCtor = await loadSupercluster();
          if (controller.signal.aborted) return;
          if (typeof SuperclusterCtor === 'function') {
            didCluster = true;
            const index = new SuperclusterCtor({ radius: 44, maxZoom: 14 });
            const features = validPois.map((poi, idx) => ({
              type: 'Feature',
              properties: { idx },
              geometry: { type: 'Point', coordinates: [Number(poi.lng), Number(poi.lat)] },
            }));
            index.load(features);
            const clusters = index.getClusters(
              [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
              Math.floor(currZoom),
            );
            const color = OSM_CLUSTER_COLORS[category] || '#0b5cab';

            clusters.forEach((feat) => {
              const [cLng, cLat] = feat.geometry.coordinates;
              if (feat.properties?.cluster) {
                const count = feat.properties.point_count;
                const label = escapeHtml(feat.properties.point_count_abbreviated || String(count));
                const size = count >= 30 ? 36 : count >= 10 ? 32 : 28;
                const html = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="${color}" fill-opacity="0.92" stroke="#ffffff" stroke-width="2.2"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="11" font-weight="800" font-family="system-ui,sans-serif">${label}</text></svg>`;
                const el = createMarkerElement(html, size, size, zIndex + 1);
                el.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  const expZoom = Math.min(16, index.getClusterExpansionZoom(feat.properties.cluster_id));
                  safeFlyTo(cLat, cLng, expZoom, { duration: 0.4 });
                });
                nextMarkers.push(
                  new maplibregl.Marker({ element: el, anchor: 'center' })
                    .setLngLat([cLng, cLat])
                    .addTo(map),
                );
              } else {
                const poi = validPois[feat.properties.idx];
                if (poi) addSinglePoi(poi);
              }
            });
          }
        }

        if (!didCluster) {
          validPois.forEach(addSinglePoi);
        }

        osmMarkersRef.current[category] = nextMarkers;
        setOsmCountMap((prev) => ({ ...prev, [category]: validPois.length }));
        setOsmErrorMap((prev) => ({ ...prev, [category]: false }));
      } catch {
        if (!controller.signal.aborted) {
          setOsmErrorMap((prev) => ({ ...prev, [category]: true }));
          setOsmCountMap((prev) => ({ ...prev, [category]: null }));
        }
      } finally {
        if (osmControllersRef.current[category] === controller) {
          osmControllersRef.current[category] = null;
          setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
        }
      }
    },
    [safeFlyTo, openDetailPopup],
  );

  refreshSingleOsmCategoryRef.current = refreshSingleOsmCategory;

  useEffect(() => {
    if (!mapReady) return;
    const prev = prevOsmTogglesRef.current;
    OSM_CATEGORIES.forEach((cat) => {
      if (prev[cat] !== osmToggles[cat]) {
        refreshSingleOsmCategory(cat, osmToggles[cat]);
        prev[cat] = osmToggles[cat];
      }
    });
  }, [osmToggles, mapReady, refreshSingleOsmCategory]);

  // Global Airports SVG Markers Layer (lazy-loaded 5,300+ commercial airports, zIndex 23)
  const refreshGlobalAirportsLayer = useCallback(async () => {
    const map = mapRef.current;
    const maplibregl = maplibreglRef.current;
    if (!map || !maplibregl) return;

    removeMarkerList(airportMarkersRef);
    if (!showGlobalAirportsRef.current) {
      setAirportVisibleCount(null);
      return;
    }

    let store = airportStoreRef.current;
    if (!store) {
      try {
        store = await loadGlobalAirports();
        airportStoreRef.current = store;
      } catch {
        return;
      }
    }
    if (!showGlobalAirportsRef.current || mapRef.current !== map) return;

    const bounds = map.getBounds();
    const zoom = map.getZoom();
    const visibleAirports = queryAirportsInBounds(
      {
        south: bounds.getSouth(),
        north: bounds.getNorth(),
        west: bounds.getWest(),
        east: bounds.getEast(),
      },
      store,
      { zoom, maxResults: 90 },
    );

    setAirportVisibleCount(visibleAirports.length);
    const activeLang = langRef.current;

    visibleAirports.forEach((ap) => {
      if (!isValidLatLng(ap.lat, ap.lng)) return;
      const spec = buildAirportPinSpec(ap);
      const el = createMarkerElement(spec.html, spec.iconSize[0], spec.iconSize[1], 23);
      const detailKey = `airport_${ap.iata}`;
      detailRegistryRef.current.set(detailKey, { kind: 'airport', airport: ap });
      const links = buildAirportBoardLinks(ap);

      const subParts = [
        ap.icao ? `ICAO ${ap.icao}` : '',
        ap.city || ap.country,
        ap.rwyCount > 0 ? `${ap.rwyCount} rwys · ${ap.maxRwyM.toLocaleString()}m` : '',
      ].filter(Boolean);

      const popupHtml = `
        <div>
          <div class="jp-popup-title">${escapeHtml(ap.iata)} · ${escapeHtml(ap.name)}</div>
          <div class="jp-popup-sub">${escapeHtml(subParts.join(' · '))}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
            ${links?.fr24 ? `<a href="${escapeHtml(links.fr24)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#0b5cab;font-weight:700;text-decoration:none;">FR24 ↗</a>` : ''}
            ${links?.fa ? `<a href="${escapeHtml(links.fa)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#0d9468;font-weight:700;text-decoration:none;">FlightAware ↗</a>` : ''}
            ${links?.homeUrl ? `<a href="${escapeHtml(links.homeUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#475569;font-weight:700;text-decoration:none;">FIDS ↗</a>` : ''}
          </div>
          <div class="jp-popup-detail-footer">
            <span style="font-size:10px;color:#64748b;">OurAirports</span>
            <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(activeLang, 'map.airportDetailsBtn'))}</button>
          </div>
        </div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (pickModeRef.current || measureModeRef.current) return;
        openDetailPopup([ap.lng, ap.lat], popupHtml, detailKey);
      });

      airportMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([ap.lng, ap.lat])
          .addTo(map),
      );
    });
  }, [openDetailPopup]);

  useEffect(() => {
    if (!mapReady) return;
    refreshGlobalAirportsLayer();
  }, [showGlobalAirports, mapReady, refreshGlobalAirportsLayer]);

  // Live OpenSky ADS-B Radar SVG Markers Layer (default OFF, zIndex 27, 30s throttled)
  const refreshAdsbRadarLayer = useCallback(
    async (force = false) => {
      const map = mapRef.current;
      const maplibregl = maplibreglRef.current;
      const container = containerRef.current;
      if (!map || !maplibregl || !container) return;

      adsbControllerRef.current?.abort();
      adsbControllerRef.current = null;

      if (!showAdsbRadarRef.current) {
        removeMarkerList(adsbMarkersRef);
        setAdsbVisibleCount(null);
        onAdsbStatusChangeRef.current?.({
          loading: false,
          count: 0,
          rateLimited: false,
          retryAfterSec: 0,
          error: '',
        });
        return;
      }

      if (container.clientWidth < 40 || container.clientHeight < 40) return;

      const controller = new AbortController();
      adsbControllerRef.current = controller;
      onAdsbStatusChangeRef.current?.({
        loading: true,
        count: adsbMarkersRef.current.length,
        rateLimited: false,
        retryAfterSec: 0,
        error: '',
      });

      const b = map.getBounds();
      const res = await fetchLiveAdsbAircraftInBounds(
        {
          south: b.getSouth(),
          north: b.getNorth(),
          west: b.getWest(),
          east: b.getEast(),
        },
        { force, externalSignal: controller.signal },
      );

      if (controller.signal.aborted || !showAdsbRadarRef.current || mapRef.current !== map) return;

      removeMarkerList(adsbMarkersRef);
      const list = Array.isArray(res?.aircraft) ? res.aircraft : [];
      setAdsbVisibleCount(list.length);
      const activeLang = langRef.current;

      list.forEach((ac) => {
        if (!isValidLatLng(ac.lat, ac.lng)) return;
        const spec = buildLiveAircraftPinSpec(ac);
        const el = createMarkerElement(spec.html, spec.iconSize[0], spec.iconSize[1], 27);
        const detailKey = `adsb_${ac.icao24}`;
        detailRegistryRef.current.set(detailKey, { kind: 'radar_aircraft', aircraft: ac });

        const title = ac.callsign || ac.icao24 || 'Aircraft';
        const sub = [ac.originCountry, `ICAO24 ${ac.icao24}`, ac.phase].filter(Boolean).join(' · ');
        const popupHtml = `
          <div>
            <div class="jp-popup-title">✈ ${escapeHtml(title)}</div>
            <div class="jp-popup-sub">${escapeHtml(sub)}</div>
            <div class="num" style="font-size:11.5px;color:#334155;margin-top:4px;">
              ${escapeHtml(ac.altitudeFt.toLocaleString())} ft · ${escapeHtml(String(ac.speedKmh))} km/h · ${escapeHtml(String(ac.headingDeg))}°
            </div>
            <div class="jp-popup-detail-footer">
              <span style="font-size:10px;color:#64748b;">OpenSky ADS-B</span>
              <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(activeLang, 'map.radarInspectBtn'))}</button>
            </div>
          </div>
        `;

        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (pickModeRef.current || measureModeRef.current) return;
          openDetailPopup([ac.lng, ac.lat], popupHtml, detailKey);
        });

        adsbMarkersRef.current.push(
          new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([ac.lng, ac.lat])
            .addTo(map),
        );
      });

      onAdsbStatusChangeRef.current?.({
        loading: false,
        count: list.length,
        rateLimited: Boolean(res?.rateLimited),
        retryAfterSec: Number(res?.retryAfterSec) || 0,
        error: res?.ok === false && !res?.rateLimited ? res?.error || 'Unavailable' : '',
      });
    },
    [openDetailPopup],
  );

  useEffect(() => {
    if (!mapReady) return;
    refreshAdsbRadarLayer(false);
  }, [showAdsbRadar, isVisible, mapReady, refreshAdsbRadarLayer]);

  useEffect(() => {
    if (!mapReady || !adsbRefreshNonce || !showAdsbRadarRef.current) return;
    refreshAdsbRadarLayer(true);
  }, [adsbRefreshNonce, mapReady, refreshAdsbRadarLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return undefined;
    const onMoveEnd = () => {
      const current = osmTogglesRef.current;
      OSM_CATEGORIES.forEach((cat) => {
        if (current[cat]) refreshSingleOsmCategory(cat, true);
      });
      if (showGlobalAirportsRef.current) {
        refreshGlobalAirportsLayer();
      }
      if (showAdsbRadarRef.current) {
        refreshAdsbRadarLayer(false);
      }
    };
    map.on('moveend', onMoveEnd);
    return () => map.off('moveend', onMoveEnd);
  }, [mapReady, refreshSingleOsmCategory, refreshGlobalAirportsLayer, refreshAdsbRadarLayer]);

  const handleZoomForOsm = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    safeFlyTo(center.lat, center.lng, 14, { duration: 0.45 });
  }, [safeFlyTo]);

  const handleToggle3d = () => {
    const map = mapRef.current;
    const next = !view3d;
    setView3d(next);
    if (map) {
      map.easeTo({
        pitch: next ? 52 : 0,
        bearing: next ? -18 : 0,
        duration: 500,
      });
    }
  };

  const totalMeasureKm = measurePoints.reduce((acc, pt, idx) => {
    if (idx === 0) return 0;
    return acc + haversineKm(measurePoints[idx - 1], pt);
  }, 0);

  const fitBoundsScope = (onlyVisible) => {
    const pts = [];
    (trip?.days || []).forEach((d) => {
      if (onlyVisible && visibleDayIds[d.id] === false) return;
      (d.stops || []).forEach((s) => {
        if (isValidLatLng(s?.lat, s?.lng)) {
          pts.push([Number(s.lat), Number(s.lng)]);
        }
      });
    });
    if (pts.length) {
      safeFitBounds(pts, { padding: [46, 46], maxZoom: 15, animate: true });
    } else {
      const c = matchCityCoords(trip?.region, trip?.days);
      safeFlyTo(c.lat, c.lng, 12);
    }
  };

  const handleLocateMe = () => {
    const map = mapRef.current;
    if (!map || !navigator.geolocation) {
      setGeoMessage(t(lang, 'map.geoDenied'));
      setTimeout(() => setGeoMessage(''), 3000);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (!isValidLatLng(latitude, longitude)) return;
        const fc = {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'Point', coordinates: [longitude, latitude] },
            },
          ],
        };
        userLocationFcRef.current = fc;
        setGeoJsonSource(map, 'jp-user-location', fc);
        safeFlyTo(latitude, longitude, 15);
      },
      () => {
        setGeoMessage(t(lang, 'map.geoDenied'));
        setTimeout(() => setGeoMessage(''), 3000);
      },
      { timeout: 6000 },
    );
  };

  const days = trip?.days || [];
  const visibleDayCount = days.filter((d) => visibleDayIds[d.id] !== false).length;
  const isPartialDays = visibleDayCount > 0 && visibleDayCount < days.length;

  const toggleDayVisibility = (dayId) => {
    setVisibleDayIds((prev) => ({
      ...prev,
      [dayId]: prev[dayId] === false ? true : false,
    }));
  };

  const setAllDaysVisibility = (on) => {
    const next = {};
    days.forEach((d) => {
      next[d.id] = on;
    });
    setVisibleDayIds(next);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} className="map-container" id="japan-map-canvas" />

      {webglError && (
        <div className="map-webgl-banner" id="map-webgl-error" role="alert">
          <strong>{t(lang, 'map.webglError')}</strong>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => setMapNonce((n) => n + 1)}
          >
            <RefreshCw size={13} />
            <span>{t(lang, 'map.webglReload')}</span>
          </button>
        </div>
      )}

      {!webglError && webglLost && (
        <div className="map-webgl-banner" id="map-webgl-lost-banner" role="alert">
          <strong>{t(lang, 'map.webglContextLost')}</strong>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => setMapNonce((n) => n + 1)}
          >
            <RefreshCw size={13} />
            <span>{t(lang, 'map.webglReload')}</span>
          </button>
        </div>
      )}

      {/* Top Floating Controls */}
      <div className="map-toolbar">
        <div className="map-toolbar-group">
          <button
            type="button"
            id="map-layers-btn"
            className={`map-pill ${layersOpen ? 'active' : ''}`}
            onClick={() => {
              setLayersOpen((v) => {
                const next = !v;
                if (next && activePopupRef.current) {
                  try {
                    activePopupRef.current.remove();
                  } catch {
                    // Ignore
                  }
                  activePopupRef.current = null;
                }
                return next;
              });
            }}
          >
            <Layers size={14} />
            <span>{t(lang, 'map.layers')}</span>
          </button>

          {isPartialDays && (
            <button type="button" className="map-pill" onClick={() => fitBoundsScope(true)}>
              <Crosshair size={13} />
              <span>{t(lang, 'map.fitDay')}</span>
            </button>
          )}

          <button type="button" className="map-pill" onClick={() => fitBoundsScope(false)}>
            <Maximize2 size={13} />
            <span>{t(lang, 'map.fitAll')}</span>
          </button>
          {onOpenRailTab && (
            <button
              type="button"
              className="map-pill mobile-only"
              onClick={onOpenRailTab}
            >
              <TrainFront size={13} />
              <span>{t(lang, 'nav.rail')}</span>
            </button>
          )}
        </div>

        <div className="map-toolbar-group">
          {onToggleReplay && replayWaypoints.length > 0 && (
            <button
              type="button"
              id="map-replay-btn"
              className={`map-pill ${replayActive ? 'active' : ''}`}
              onClick={() => {
                if (!replayActive && globeMode) onToggleGlobeMode?.(false);
                onToggleReplay(!replayActive);
              }}
            >
              <Play size={13} />
              <span>{t(lang, 'replay.toolbarBtn')}</span>
            </button>
          )}
          {onToggleGlobeMode && (
            <button
              type="button"
              id="map-globe-toggle-btn"
              className={`map-pill ${globeMode ? 'active' : ''}`}
              onClick={() => onToggleGlobeMode(!globeMode)}
            >
              <Globe size={13} />
              <span>{t(lang, 'map.globeToggle')}</span>
            </button>
          )}

          <button
            type="button"
            id="map-3d-toggle-btn"
            className={`map-pill ${view3d ? 'active' : ''}`}
            onClick={handleToggle3d}
          >
            <Box size={13} />
            <span>{view3d ? t(lang, 'map.toggle2d') : t(lang, 'map.toggle3d')}</span>
          </button>

          <button type="button" className="map-pill" onClick={handleLocateMe}>
            <Navigation size={13} />
            <span>{t(lang, 'map.locateMe')}</span>
          </button>

          <button
            type="button"
            className={`map-pill ${measureMode ? 'active' : ''}`}
            onClick={() => {
              setMeasureMode((m) => !m);
              if (measureMode) setMeasurePoints([]);
            }}
          >
            <Ruler size={13} />
            <span>{t(lang, 'map.measure')}</span>
          </button>
        </div>
      </div>

      {/* Layers Popover */}
      {layersOpen && (
        <div className="map-layers-popover" id="map-layers-popover">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 12 }}>{t(lang, 'map.basemap')}</strong>
            <button type="button" className="btn btn-xs" onClick={() => setLayersOpen(false)}>
              <X size={12} />
            </button>
          </div>
          <div className="pill-row">
            {BASEMAP_OPTIONS.map((bm) => (
              <button
                key={bm.id}
                type="button"
                id={`basemap-btn-${bm.id}`}
                className={`pill-btn ${basemap === bm.id ? 'active' : ''}`}
                onClick={() => setBasemap(bm.id)}
              >
                {t(lang, bm.key)}
              </button>
            ))}
          </div>

          <div className="dropdown-divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ fontSize: 12 }}>{t(lang, 'map.dayLayersTitle')}</strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className="btn btn-xs" onClick={() => setAllDaysVisibility(true)}>
                {t(lang, 'map.showAllDays')}
              </button>
              <button type="button" className="btn btn-xs" onClick={() => setAllDaysVisibility(false)}>
                {t(lang, 'map.hideAllDays')}
              </button>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 5 }}>
            {days.map((d, idx) => {
              const checked = visibleDayIds[d.id] !== false;
              return (
                <label
                  key={d.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11.5,
                    cursor: 'pointer',
                    padding: '3px 6px',
                    borderRadius: 6,
                    background: checked ? '#f8fafc' : 'transparent',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDayVisibility(d.id)}
                  />
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: getDayColor(idx),
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontWeight: 700 }}>D{idx + 1}</span>
                  <span className="num" style={{ fontSize: 10, color: '#64748b', marginLeft: 'auto' }}>
                    {d.stops?.length || 0}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="dropdown-divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ fontSize: 12 }}>{t(lang, 'map.nationwideRailTitle')}</strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                id="map-all-rail-on"
                className="btn btn-xs"
                onClick={() => onSetAllNationwideRailLayers?.(true)}
              >
                {t(lang, 'map.showAllDays')}
              </button>
              <button
                type="button"
                id="map-all-rail-off"
                className="btn btn-xs"
                onClick={() => onSetAllNationwideRailLayers?.(false)}
              >
                {t(lang, 'map.hideAllDays')}
              </button>
            </div>
          </div>
          {RAIL_CATEGORIES.map((rc) => (
            <label
              key={rc.id}
              style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                id={`map-rail-toggle-${rc.id}`}
                checked={Boolean(nationwideRailToggles?.[rc.id])}
                onChange={() => onToggleNationwideRailLayer?.(rc.id)}
              />
              <span
                style={{
                  width: 16,
                  height: 4,
                  borderRadius: 99,
                  background: rc.color,
                  display: 'inline-block',
                  flexShrink: 0,
                }}
              />
              <span style={{ flex: 1 }}>{t(lang, `rail.cat.${rc.id}`)}</span>
              {loadingNationwideRail && nationwideRailToggles?.[rc.id] && (
                <span style={{ fontSize: 10, color: '#0b5cab', fontWeight: 700 }}>…</span>
              )}
            </label>
          ))}

          <div className="dropdown-divider" />
          <strong style={{ fontSize: 12 }}>{t(lang, 'map.layers')}</strong>

          <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showGourmet}
              onChange={(e) => setShowGourmet(e.target.checked)}
            />
            <span>{t(lang, 'map.overlayGourmet')}</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              id="photo-footprints-toggle"
              checked={showPhotos}
              onChange={(e) => setShowPhotos(e.target.checked)}
            />
            <span style={{ flex: 1 }}>{t(lang, 'photos.mapLayerToggle')}</span>
            {(trip?.photoFootprints || []).length > 0 && (
              <span className="tag num" style={{ fontSize: 10, padding: '0 6px' }}>
                {(trip?.photoFootprints || []).length}
              </span>
            )}
          </label>

          {onToggleGlobalAirports && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                id="global-airports-toggle"
                checked={Boolean(showGlobalAirports)}
                onChange={(e) => onToggleGlobalAirports(e.target.checked)}
              />
              <span style={{ flex: 1 }}>{t(lang, 'map.overlayAirports')}</span>
              {showGlobalAirports && airportVisibleCount !== null && (
                <span className="tag tag-blue num" style={{ fontSize: 10, padding: '0 6px' }}>
                  {airportVisibleCount}
                </span>
              )}
            </label>
          )}

          {onToggleFlightArcs && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                id="flight-arcs-toggle"
                checked={Boolean(showFlightArcs)}
                onChange={(e) => onToggleFlightArcs(e.target.checked)}
              />
              <span style={{ flex: 1 }}>{t(lang, 'map.overlayFlightArcs')}</span>
            </label>
          )}

          {onToggleAdsbRadar && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                id="adsb-radar-toggle"
                checked={Boolean(showAdsbRadar)}
                onChange={(e) => onToggleAdsbRadar(e.target.checked)}
              />
              <span style={{ flex: 1 }}>{t(lang, 'map.overlayAdsbRadar')}</span>
              {showAdsbRadar && adsbVisibleCount !== null && (
                <span className="tag tag-green num" style={{ fontSize: 10, padding: '0 6px' }}>
                  {adsbVisibleCount}
                </span>
              )}
            </label>
          )}

          {onToggleVisitedCountries && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
              <input
                type="checkbox"
                id="visited-countries-toggle"
                checked={Boolean(showVisitedCountries || globeMode)}
                onChange={(e) => onToggleVisitedCountries(e.target.checked)}
              />
              <span style={{ flex: 1 }}>{t(lang, 'map.overlayVisitedCountries')}</span>
              {visitedCountryCodes.length > 0 && (
                <span className="tag tag-green num" style={{ fontSize: 10, padding: '0 6px' }}>
                  {visitedCountryCodes.length}
                </span>
              )}
            </label>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              id="osm-cluster-toggle"
              checked={clusterPois}
              onChange={(e) => {
                const next = e.target.checked;
                clusterPoisRef.current = next;
                setClusterPois(next);
                OSM_CATEGORIES.forEach((cat) => {
                  if (osmTogglesRef.current[cat]) {
                    refreshSingleOsmCategory(cat, true);
                  }
                });
              }}
            />
            <span style={{ flex: 1 }}>{t(lang, 'map.clusterToggle')}</span>
            <span style={{ fontSize: 9.5, color: '#64748b' }}>{t(lang, 'map.clusterHint')}</span>
          </label>

          <div className="dropdown-divider" />
          {zoomWarning && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                padding: '6px 8px',
                borderRadius: 7,
                background: '#fffbeb',
                border: '1px solid #fde68a',
                fontSize: 11,
                color: '#92400e',
              }}
            >
              <span style={{ lineHeight: 1.35 }}>{t(lang, 'map.zoomNotice')}</span>
              <button
                type="button"
                id="osm-zoom-in-btn"
                className="btn btn-xs btn-primary"
                style={{ flexShrink: 0 }}
                onClick={handleZoomForOsm}
              >
                {t(lang, 'map.zoomInNow')}
              </button>
            </div>
          )}
          {OSM_LAYER_GROUPS.map((group) => (
            <div key={group.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: '#64748b',
                  letterSpacing: '0.02em',
                  marginTop: 2,
                }}
              >
                {t(lang, group.labelKey)}
              </div>
              {group.items.map((ov) => (
                <label
                  key={ov.id}
                  style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    id={`osm-toggle-${ov.id}`}
                    checked={Boolean(osmToggles[ov.id])}
                    onChange={(e) =>
                      setOsmToggles((prev) => ({ ...prev, [ov.id]: e.target.checked }))
                    }
                  />
                  {renderLayerSwatch(ov)}
                  <span style={{ flex: 1 }}>{t(lang, ov.key)}</span>
                  {osmLoadingMap[ov.id] ? (
                    <span style={{ fontSize: 10, color: '#0b5cab', fontWeight: 700 }}>…</span>
                  ) : osmErrorMap[ov.id] && osmToggles[ov.id] ? (
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      title={`${t(lang, 'map.osmError')} ${getLastOverpassError()}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        refreshSingleOsmCategory(ov.id, true);
                      }}
                    >
                      {t(lang, 'map.osmRetry')}
                    </button>
                  ) : osmToggles[ov.id] && osmCountMap[ov.id] !== null ? (
                    <span className="tag tag-green num" style={{ fontSize: 10, padding: '1px 6px' }}>
                      {osmCountMap[ov.id]}
                    </span>
                  ) : ov.extra ? (
                    <span className="num" style={{ fontSize: 9.5, color: '#64748b' }}>
                      {ov.extra}
                    </span>
                  ) : null}
                </label>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Interactive Day Layer Legend */}
      <div className="map-legend">
        {days.map((d, idx) => {
          const on = visibleDayIds[d.id] !== false;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => toggleDayVisibility(d.id)}
              title={`Toggle Day ${idx + 1} layer`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontWeight: 700,
                border: '1px solid',
                borderColor: on ? getDayColor(idx) : '#cbd5e1',
                background: on ? '#ffffff' : '#f1f5f9',
                opacity: on ? 1 : 0.45,
                borderRadius: 999,
                padding: '2px 7px',
                fontSize: 10.5,
                cursor: 'pointer',
                color: '#0f172a',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: getDayColor(idx),
                  display: 'inline-block',
                }}
              />
              <span>D{idx + 1}</span>
            </button>
          );
        })}
      </div>

      {/* Banners */}
      {pickMode && (
        <div className="map-banner">
          <span>{t(lang, 'map.pickModeBanner')}</span>
          <button type="button" className="btn btn-xs" onClick={onCancelPick}>
            {t(lang, 'map.cancelPick')}
          </button>
        </div>
      )}

      {!pickMode && measureMode && (
        <div className="map-banner">
          <span className="num">
            {t(lang, 'map.measureActive')} · {totalMeasureKm.toFixed(2)} km
          </span>
          <button
            type="button"
            className="btn btn-xs"
            onClick={() => {
              setMeasurePoints([]);
              setMeasureMode(false);
            }}
          >
            {t(lang, 'map.measureClear')}
          </button>
        </div>
      )}

      {!pickMode && !measureMode && (zoomWarning || isAnyOsmLoading || geoMessage) && (
        <div className="map-banner">
          <span>
            {isAnyOsmLoading
              ? t(lang, 'map.loadingOsm')
              : zoomWarning
                ? t(lang, 'map.zoomNotice')
                : geoMessage}
          </span>
          {!isAnyOsmLoading && zoomWarning && (
            <button type="button" className="btn btn-xs btn-primary" onClick={handleZoomForOsm}>
              {t(lang, 'map.zoomInNow')}
            </button>
          )}
        </div>
      )}
      {replayActive && replayWaypoints.length > 0 && (
        <TripReplayOverlay
          lang={lang}
          tripTitle={trip?.title || ''}
          waypoints={replayWaypoints}
          mapCanvasEl={mapRef.current?.getCanvas?.() || null}
          onFocusWaypoint={(wp, opts) => {
            const map = mapRef.current;
            if (!map || !wp) return;
            try {
              map.flyTo({
                center: [wp.lng, wp.lat],
                zoom: 14.4,
                pitch: 46,
                bearing: ((wp.dayNumber || 1) * 16) % 50 - 25,
                duration: opts?.speed === 2 ? 850 : 1450,
                essential: true,
              });
            } catch {
              safeFlyTo(wp.lat, wp.lng, 14.4);
            }
          }}
          onClose={() => onToggleReplay?.(false)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
