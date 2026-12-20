import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  Maximize2,
  Navigation,
  Ruler,
  TrainFront,
  X,
} from 'lucide-react';
import { buildGourmetLinks } from '../data/gourmetData';
import { matchCityCoords } from '../data/japanCities';
import { RAIL_CATEGORIES } from '../data/japanRailData';
import { getDayColor } from '../data/seedTrips';
import { loadNationwideRailways, loadNationwideStations } from '../services/japanRailService';
import {
  buildStationTimetableLinks,
  fetchOsmNearbyPoisWithStatus,
  fetchStationPlatformsAndLines,
  getLastOverpassError,
} from '../services/osmPoiApi';
import { buildLegCacheKey, isRoadRoutableMode } from '../services/routingApi';
import { formatMoney } from '../utils/currency';
import { escapeHtml, haversineKm } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import {
  buildNumberedStopPinHtml,
  buildOsmPoiPinSpec,
  buildVectorPinHtml,
  getKonbiniBrandTheme,
} from '../utils/mapPinIcons';

let superclusterPromise = null;
function loadSupercluster() {
  if (!superclusterPromise) {
    superclusterPromise = import('supercluster')
      .then((mod) => mod.default || mod)
      .catch(() => null);
  }
  return superclusterPromise;
}

const OSM_CLUSTER_COLORS = {
  konbini: '#ea580c',
  drugstore: '#dc2626',
  cafe: '#b45309',
  station: '#0b5cab',
  toilet: '#0284c7',
};

const BASEMAPS = {
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  gsi: {
    url: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
    attribution: '&copy; 国土地理院 (GSI Japan)',
    maxZoom: 18,
  },
  carto: {
    url: 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
    attribution: '&copy; 国土地理院 標準地図 (GSI Japan)',
    maxZoom: 18,
  },
};

const OSM_CATEGORIES = ['konbini', 'drugstore', 'cafe', 'station', 'toilet'];

const OSM_LAYER_META = [
  { id: 'konbini', key: 'map.overlayKonbini', shape: 'square', color: '#ea580c', extra: '7-11 / FM / L' },
  { id: 'drugstore', key: 'map.overlayDrugstore', shape: 'circle-cross', color: '#dc2626' },
  { id: 'cafe', key: 'map.overlayCafe', shape: 'teardrop', color: '#b45309' },
  { id: 'station', key: 'map.overlayStation', shape: 'capsule', color: '#0b5cab' },
  { id: 'toilet', key: 'map.overlayToilet', shape: 'diamond', color: '#0284c7' },
];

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
          background: '#0b5cab',
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
    );
  }
  return (
    <span
      style={{
        width: 11,
        height: 11,
        borderRadius: 2,
        transform: 'rotate(45deg)',
        background: '#0284c7',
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

function isValidLatLng(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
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
  nationwideRailToggles,
  onToggleNationwideRailLayer,
  onSetAllNationwideRailLayers,
  selectedRailHighlight,
  realRoutesByLegKey = {},
  onOpenRailTab,
  isVisible = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const dayLayerGroupsRef = useRef(new Map());
  const nationwideRailLayersRef = useRef({});
  const railCanvasRendererRef = useRef(null);
  const railHighlightLayerRef = useRef(null);
  const railStationDotLayerRef = useRef(null);
  const railStationLabelLayerRef = useRef(null);
  const gourmetLayerRef = useRef(null);
  const photoFootprintLayerRef = useRef(null);
  const osmLayersRef = useRef({});
  const osmControllersRef = useRef({});
  const measureLayerRef = useRef(null);
  const importedTracksLayerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const detailRegistryRef = useRef(new Map());
  const pendingViewportRef = useRef(null);
  const onOpenDetailRef = useRef(onOpenDetail);
  const onSelectStopRef = useRef(onSelectStop);
  const pickModeRef = useRef(pickMode);
  const onPickCoordsRef = useRef(onPickCoords);
  const measureModeRef = useRef(false);
  const langRef = useRef(lang);

  onOpenDetailRef.current = onOpenDetail;
  onSelectStopRef.current = onSelectStop;
  pickModeRef.current = pickMode;
  onPickCoordsRef.current = onPickCoords;
  langRef.current = lang;

  const safeFitBounds = useCallback((rawPoints, options = {}) => {
    const map = mapRef.current;
    if (!map) return;
    const validPts = (rawPoints || [])
      .map((pt) => (Array.isArray(pt) ? [Number(pt[0]), Number(pt[1])] : null))
      .filter((pt) => pt && isValidLatLng(pt[0], pt[1]));
    if (!validPts.length) return;

    map.invalidateSize({ animate: false });
    const size = map.getSize();
    const padArr = Array.isArray(options.padding) ? options.padding : [46, 46];
    const minW = (Number(padArr[0]) || 0) * 2 + 24;
    const minH = (Number(padArr[1]) || 0) * 2 + 24;

    if (!size || size.x <= minW || size.y <= minH) {
      pendingViewportRef.current = { type: 'bounds', points: validPts, options };
      return;
    }

    pendingViewportRef.current = null;
    try {
      if (validPts.length === 1) {
        map.setView(validPts[0], Math.min(options.maxZoom || 14, 15), {
          animate: Boolean(options.animate),
        });
      } else {
        map.fitBounds(validPts, options);
      }
    } catch {
      try {
        map.setView(validPts[0], Math.min(options.maxZoom || 12, 14), { animate: false });
      } catch {
        // Ignore fallback error on unmounted map
      }
    }
  }, []);

  const safeFlyTo = useCallback((lat, lng, zoom = 15, options = {}) => {
    const map = mapRef.current;
    if (!map || !isValidLatLng(lat, lng)) return;
    const nLat = Number(lat);
    const nLng = Number(lng);
    const nZoom = Number.isFinite(Number(zoom)) ? Number(zoom) : 15;

    map.invalidateSize({ animate: false });
    const size = map.getSize();
    if (!size || size.x < 40 || size.y < 40) {
      pendingViewportRef.current = { type: 'flyTo', lat: nLat, lng: nLng, zoom: nZoom, options };
      return;
    }

    pendingViewportRef.current = null;
    try {
      map.flyTo([nLat, nLng], nZoom, options);
    } catch {
      try {
        map.setView([nLat, nLng], nZoom, { animate: false });
      } catch {
        // Ignore fallback error
      }
    }
  }, []);

  const flushPendingViewport = useCallback(() => {
    const map = mapRef.current;
    const pending = pendingViewportRef.current;
    if (!map || !pending) return;
    map.invalidateSize({ animate: false });
    const size = map.getSize();
    if (!size || size.x < 120 || size.y < 120) return;

    pendingViewportRef.current = null;
    if (pending.type === 'bounds') {
      safeFitBounds(pending.points, { ...pending.options, animate: false });
    } else if (pending.type === 'flyTo') {
      safeFlyTo(pending.lat, pending.lng, pending.zoom, { ...pending.options, duration: 0.45 });
    }
  }, [safeFitBounds, safeFlyTo]);

  const flushPendingViewportRef = useRef(flushPendingViewport);
  flushPendingViewportRef.current = flushPendingViewport;

  const [basemap, setBasemap] = useState('osm');
  const [layersOpen, setLayersOpen] = useState(false);
  const [visibleDayIds, setVisibleDayIds] = useState({});
  const [showGourmet, setShowGourmet] = useState(false);
  const [showPhotos, setShowPhotos] = useState(true);
  const [clusterPois, setClusterPois] = useState(true);
  const clusterPoisRef = useRef(true);
  clusterPoisRef.current = clusterPois;
  const [railDataset, setRailDataset] = useState(null);
  const [railStationsDataset, setRailStationsDataset] = useState(null);
  const [loadingNationwideRail, setLoadingNationwideRail] = useState(false);
  const [osmToggles, setOsmToggles] = useState({
    konbini: false,
    drugstore: false,
    cafe: false,
    station: false,
    toilet: false,
  });
  const [osmLoadingMap, setOsmLoadingMap] = useState({
    konbini: false,
    drugstore: false,
    cafe: false,
    station: false,
    toilet: false,
  });
  const [osmCountMap, setOsmCountMap] = useState({
    konbini: null,
    drugstore: null,
    cafe: null,
    station: null,
    toilet: null,
  });
  const [osmErrorMap, setOsmErrorMap] = useState({
    konbini: false,
    drugstore: false,
    cafe: false,
    station: false,
    toilet: false,
  });
  const [zoomWarning, setZoomWarning] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState([]);
  const [geoMessage, setGeoMessage] = useState('');

  const osmTogglesRef = useRef(osmToggles);
  const refreshSingleOsmCategoryRef = useRef(null);
  osmTogglesRef.current = osmToggles;
  measureModeRef.current = measureMode;

  const isAnyOsmLoading = Object.values(osmLoadingMap).some(Boolean);
  const anyNationwideRailOn = Object.values(nationwideRailToggles || {}).some(Boolean);

  // Sync per-Day layer checkboxes when trip or left-panel activeDayIndex changes (Rule 1.A)
  useEffect(() => {
    const days = trip?.days || [];
    const next = {};
    days.forEach((d, idx) => {
      next[d.id] = activeDayIndex === -1 ? true : activeDayIndex === idx;
    });
    setVisibleDayIds(next);
  }, [trip?.id, trip?.days?.length, activeDayIndex]);

  // Initialize Leaflet Map once with 5 independent OSM LayerGroups
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const centerCity = matchCityCoords(trip?.region, trip?.days);
    const initCenter = isValidLatLng(centerCity?.lat, centerCity?.lng)
      ? [Number(centerCity.lat), Number(centerCity.lng)]
      : [35.6812, 139.7671];
    const map = L.map(containerRef.current, {
      center: initCenter,
      zoom: 12,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    map.createPane('nationwideRailPane').style.zIndex = '412';
    map.createPane('routePane').style.zIndex = '430';
    map.createPane('poiToiletPane').style.zIndex = '446';
    map.createPane('poiCafePane').style.zIndex = '448';
    map.createPane('poiDrugstorePane').style.zIndex = '450';
    map.createPane('poiKonbiniPane').style.zIndex = '452';
    map.createPane('poiStationPane').style.zIndex = '456';
    map.createPane('gourmetPane').style.zIndex = '465';
    map.createPane('photoFootprintPane').style.zIndex = '468';
    map.createPane('railHighlightPane').style.zIndex = '470';
    map.createPane('railStationDotPane').style.zIndex = '474';
    map.createPane('railStationLabelPane').style.zIndex = '476';
    map.createPane('itineraryPane').style.zIndex = '480';
    map.createPane('measurePane').style.zIndex = '495';

    const cfg = BASEMAPS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    railCanvasRendererRef.current = L.canvas({ pane: 'nationwideRailPane', padding: 0.4 });
    RAIL_CATEGORIES.forEach((rc) => {
      nationwideRailLayersRef.current[rc.id] = L.layerGroup().addTo(map);
    });
    railHighlightLayerRef.current = L.layerGroup().addTo(map);
    railStationDotLayerRef.current = L.layerGroup().addTo(map);
    railStationLabelLayerRef.current = L.layerGroup().addTo(map);
    OSM_CATEGORIES.forEach((cat) => {
      osmLayersRef.current[cat] = L.layerGroup().addTo(map);
      osmControllersRef.current[cat] = null;
    });
    gourmetLayerRef.current = L.layerGroup().addTo(map);
    photoFootprintLayerRef.current = L.layerGroup().addTo(map);
    importedTracksLayerRef.current = L.layerGroup().addTo(map);
    measureLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', (e) => {
      if (pickModeRef.current) {
        onPickCoordsRef.current?.({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
        return;
      }
      if (measureModeRef.current) {
        setMeasurePoints((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
      }
    });

    // 2-Stage Popup Detail Button Binding (works across re-rendered popups too)
    map.on('popupopen', (e) => {
      const bindDetailBtn = () => {
        const el = e.popup?.getElement();
        if (!el) return;
        const btn = el.querySelector('.jp-popup-detail-btn');
        if (!btn) return;
        const itemId = btn.getAttribute('data-detail-id');
        btn.onclick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const payload = detailRegistryRef.current.get(itemId);
          if (payload) {
            onOpenDetailRef.current?.(payload);
          }
        };
      };
      bindDetailBtn();

      // If this popup belongs to an OSM Railway Station, fetch real platforms & passing lines live
      const el = e.popup?.getElement();
      const btn = el?.querySelector('.jp-popup-detail-btn');
      const itemId = btn?.getAttribute('data-detail-id');
      const payload = itemId ? detailRegistryRef.current.get(itemId) : null;
      if (payload?.kind === 'osm' && payload.poi?.category === 'station' && !payload.stationInfo) {
        fetchStationPlatformsAndLines(payload.poi).then((info) => {
          const updated = { ...payload, stationInfo: info };
          detailRegistryRef.current.set(itemId, updated);
          if (e.popup?.isOpen()) {
            e.popup.setContent(buildStationPopupHtml(payload.poi, itemId, langRef.current, info, false));
            bindDetailBtn();
          }
        });
      }
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      flushPendingViewportRef.current?.();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      OSM_CATEGORIES.forEach((cat) => {
        osmControllersRef.current[cat]?.abort();
      });
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Invalidate map size and flush deferred bounds/flyTo when switching layout or mobile tabs
  useEffect(() => {
    if (!isVisible || !mapRef.current) return;
    const rafId = requestAnimationFrame(() => {
      mapRef.current?.invalidateSize({ animate: false });
      flushPendingViewport();
    });
    const id = setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
      flushPendingViewport();
      const current = osmTogglesRef.current;
      OSM_CATEGORIES.forEach((cat) => {
        if (current[cat]) {
          refreshSingleOsmCategoryRef.current?.(cat, true);
        }
      });
    }, 140);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(id);
    };
  }, [isVisible, flushPendingViewport]);

  // Cursor style for Pick/Measure modes
  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.style.cursor = pickMode || measureMode ? 'crosshair' : '';
  }, [pickMode, measureMode]);

  // Switch Basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = BASEMAPS[basemap] || BASEMAPS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
  }, [basemap]);

  // Build 1 independent Leaflet LayerGroup per Day
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Clean previous day layers
    dayLayerGroupsRef.current.forEach((grp) => {
      if (map.hasLayer(grp)) map.removeLayer(grp);
    });
    dayLayerGroupsRef.current.clear();
    markersByIdRef.current.clear();

    const days = trip?.days || [];

    days.forEach((day, dIdx) => {
      const dayGroup = L.layerGroup();
      const color = getDayColor(dIdx);
      const stops = (day.stops || []).filter(
        (s) => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)),
      );

      for (let i = 1; i < stops.length; i += 1) {
        const a = stops[i - 1];
        const b = stops[i];
        const mode = b.modeFromPrev || 'rail';
        const legKey = isRoadRoutableMode(mode) ? buildLegCacheKey(mode, a, b) : '';
        const realRoute = legKey ? realRoutesByLegKey?.[legKey] : null;
        const km = realRoute
          ? Number(realRoute.distanceKm)
          : haversineKm([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]);
        const linePts =
          realRoute && Array.isArray(realRoute.points) && realRoute.points.length >= 2
            ? realRoute.points
            : [
                [Number(a.lat), Number(a.lng)],
                [Number(b.lat), Number(b.lng)],
              ];
        const line = L.polyline(linePts, {
          pane: 'routePane',
          color,
          weight: realRoute ? 4.5 : mode === 'walk' ? 3 : 4,
          opacity: realRoute ? 0.94 : 0.85,
          dashArray: realRoute
            ? undefined
            : mode === 'walk'
              ? '5, 6'
              : mode === 'shinkansen'
                ? '10, 4'
                : undefined,
        });
        const suffix = realRoute
          ? ` · ${realRoute.durationMin}m (${t(lang, 'routing.realBadge')})`
          : '';
        line.bindTooltip(
          `D${dIdx + 1} · ${km.toFixed(1)} km · ${t(lang, `itinerary.modes.${mode}`)}${suffix}`,
          { sticky: true },
        );
        line.addTo(dayGroup);
      }

      stops.forEach((stop, sIdx) => {
        const lat = Number(stop.lat);
        const lng = Number(stop.lng);
        const isSelected = stop.id === selectedStopId;
        const icon = L.divIcon({
          className: 'jp-pin-hit',
          html: buildNumberedStopPinHtml({
            dayNumber: dIdx + 1,
            order: sIdx + 1,
            category: stop.category || 'sight',
            bg: color,
            selected: isSelected,
          }),
          iconSize: [58, 28],
          iconAnchor: [29, 14],
        });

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
        const popupHtml = `
          <div>
            <div class="jp-popup-title">${escapeHtml(stop.name)}</div>
            <div class="jp-popup-sub">Day ${dIdx + 1} #${sIdx + 1} · ${escapeHtml(stop.time || '--:--')} · ${escapeHtml(t(lang, `itinerary.cat.${stop.category || 'sight'}`))}${escapeHtml(estHkd)}</div>
            ${stop.notes ? `<div style="font-size:11.5px;color:#334155;">${escapeHtml(stop.notes.slice(0, 90))}</div>` : ''}
            <div class="jp-popup-detail-footer">
              <a href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}" target="_blank" rel="noopener" style="font-size:11px;color:#0b5cab;font-weight:700;text-decoration:none;">Google Maps ↗</a>
              <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
            </div>
          </div>
        `;

        const marker = L.marker([lat, lng], {
          icon,
          pane: 'itineraryPane',
          zIndexOffset: isSelected ? 500 : dIdx * 20 + sIdx,
        });
        marker.bindPopup(popupHtml);
        marker.on('click', () => {
          onSelectStopRef.current?.(stop.id);
        });
        marker.addTo(dayGroup);
        markersByIdRef.current.set(stop.id, {
          marker,
          dayNumber: dIdx + 1,
          order: sIdx + 1,
          category: stop.category || 'sight',
          bg: color,
        });
      });

      dayLayerGroupsRef.current.set(day.id, dayGroup);
      if (visibleDayIds[day.id] !== false) {
        dayGroup.addTo(map);
      }
    });
  }, [trip, lang, ratesFromHkd, realRoutesByLegKey]);

  // Attach / detach each Day's independent LayerGroup according to visibleDayIds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const boundsPoints = [];
    (trip?.days || []).forEach((day) => {
      const grp = dayLayerGroupsRef.current.get(day.id);
      if (!grp) return;
      const shouldShow = visibleDayIds[day.id] !== false;
      if (shouldShow) {
        if (!map.hasLayer(grp)) grp.addTo(map);
        (day.stops || []).forEach((s) => {
          if (Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng))) {
            boundsPoints.push([Number(s.lat), Number(s.lng)]);
          }
        });
      } else if (map.hasLayer(grp)) {
        map.removeLayer(grp);
      }
    });

    if (boundsPoints.length && !focusTarget && !selectedRailHighlight) {
      safeFitBounds(boundsPoints, { padding: [46, 46], maxZoom: 14, animate: true });
    }
  }, [trip, visibleDayIds, safeFitBounds]);

  // Update selected stop ring icon in-place without clearing markers or closing popups
  useEffect(() => {
    markersByIdRef.current.forEach((meta, id) => {
      const isSel = id === selectedStopId;
      meta.marker.setIcon(
        L.divIcon({
          className: 'jp-pin-hit',
          html: buildNumberedStopPinHtml({
            dayNumber: meta.dayNumber,
            order: meta.order,
            category: meta.category,
            bg: meta.bg,
            selected: isSel,
          }),
          iconSize: [58, 28],
          iconAnchor: [29, 14],
        }),
      );
      meta.marker.setZIndexOffset(isSel ? 500 : meta.dayNumber * 20 + meta.order);
    });
  }, [selectedStopId]);

  // Fly to explicit focusTarget
  useEffect(() => {
    if (!focusTarget || !isValidLatLng(focusTarget.lat, focusTarget.lng)) {
      return;
    }
    safeFlyTo(focusTarget.lat, focusTarget.lng, focusTarget.zoom || 15, { duration: 0.6 });
  }, [focusTarget, safeFlyTo]);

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

  // Render 5 independent Nationwide Japan Railway categories (Shinkansen / JR / Metro / Private / Other)
  useEffect(() => {
    const renderer = railCanvasRendererRef.current;
    if (!renderer) return;

    RAIL_CATEGORIES.forEach(({ id: catId }) => {
      const grp = nationwideRailLayersRef.current[catId];
      if (!grp) return;
      grp.clearLayers();
      if (!nationwideRailToggles?.[catId] || !railDataset?.lines) return;

      const weight =
        catId === 'shinkansen' ? 4 : catId === 'jr' ? 2.6 : catId === 'metro' ? 2.8 : 2.2;
      const dash = catId === 'shinkansen' ? '10, 5' : undefined;

      railDataset.lines.forEach((ln) => {
        if (ln.catGroup !== catId || !ln.segments?.length) return;
        const popupHtml = `
          <div>
            <div class="jp-popup-title">${escapeHtml(ln.n)}</div>
            <div class="jp-popup-sub">${escapeHtml(ln.o)} · ${escapeHtml(t(lang, `rail.cat.${catId}`))}</div>
            <div style="font-size:11.5px;color:#334155;">${ln.st} ${escapeHtml(t(lang, 'rail.stationsUnit'))} · ${ln.km} km</div>
          </div>
        `;
        ln.segments.forEach((seg) => {
          if (!seg || seg.length < 2) return;
          L.polyline(seg, {
            pane: 'nationwideRailPane',
            renderer,
            color: ln.color,
            weight,
            opacity: catId === 'shinkansen' ? 0.92 : 0.78,
            dashArray: dash,
          })
            .bindTooltip(`${ln.n} (${ln.o})`, { sticky: true })
            .bindPopup(popupHtml)
            .addTo(grp);
        });
      });
    });
  }, [railDataset, nationwideRailToggles, lang]);

  // Render Highlighted Rail Line / Limited Express / Point-to-Point Route (tracks on railHighlightPane 470)
  useEffect(() => {
    const map = mapRef.current;
    const layer = railHighlightLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (!selectedRailHighlight) return;

    const color = selectedRailHighlight.color || '#0b5cab';
    const segs = selectedRailHighlight.segments || [];
    const boundsPts = [];

    segs.forEach((seg) => {
      const cleanSeg = (seg || []).filter((pt) => Array.isArray(pt) && isValidLatLng(pt[0], pt[1]));
      if (cleanSeg.length < 2) return;
      cleanSeg.forEach((pt) => boundsPts.push(pt));
      // White outer casing for crisp visibility over any basemap
      L.polyline(cleanSeg, {
        pane: 'railHighlightPane',
        color: '#ffffff',
        weight: 8,
        opacity: 0.9,
      }).addTo(layer);
      L.polyline(cleanSeg, {
        pane: 'railHighlightPane',
        color,
        weight: 4.5,
        opacity: 1,
      })
        .bindTooltip(selectedRailHighlight.name || '', { sticky: true })
        .addTo(layer);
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
  }, [selectedRailHighlight, safeFitBounds]);

  // High-Z Rail Station Dots (474) & Station Name Labels (476) strictly ABOVE all route lines,
  // with screen-space collision avoidance & zoom-aware progressive display (Rule 3.A)
  const renderRailStationLabels = useCallback(() => {
    const map = mapRef.current;
    const dotLayer = railStationDotLayerRef.current;
    const labelLayer = railStationLabelLayerRef.current;
    if (!map || !dotLayer || !labelLayer) return;

    dotLayer.clearLayers();
    labelLayer.clearLayers();

    const size = map.getSize();
    if (!size || size.x < 60 || size.y < 60) return;

    const hlStops = selectedRailHighlight?.stops || [];
    const hasNetLayers = anyNationwideRailOn && Boolean(railStationsDataset?.stations?.length);
    if (!hlStops.length && !hasNetLayers) return;

    const zoom = map.getZoom();
    const viewBounds = map.getBounds().pad(0.12);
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
      for (const b of placedBoxes) {
        if (!(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2)) {
          return false;
        }
      }
      placedBoxes.push(box);
      return true;
    };

    const addStationLabel = (lat, lng, name, color, isHighlighted, onClickFn) => {
      const cls = isHighlighted ? 'jp-rail-st-label jp-rail-st-label--hl' : 'jp-rail-st-label jp-rail-st-label--net';
      const icon = L.divIcon({
        className: 'jp-rail-st-label-wrap',
        html: `<div class="${cls}" style="--st-col:${escapeHtml(color)}">${escapeHtml(name)}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      const marker = L.marker([lat, lng], {
        icon,
        pane: 'railStationLabelPane',
        zIndexOffset: isHighlighted ? 300 : 100,
      });
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        onClickFn();
      });
      marker.addTo(labelLayer);
    };

    // Priority 1: Highlighted Express / Shinkansen / Nationwide Line stations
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
        .sort((a, b) => b.priority - a.priority);

      prioritized.forEach(({ st }) => {
        const lat = Number(st.lat);
        const lng = Number(st.lng);
        const key = `${st.name}_${lat.toFixed(3)}_${lng.toFixed(3)}`;
        seenStationKeys.add(key);

        const dot = L.circleMarker([lat, lng], {
          pane: 'railStationDotPane',
          radius: 5,
          color: hlColor,
          weight: 2.5,
          fillColor: '#ffffff',
          fillOpacity: 1,
        });
        dot.bindTooltip(st.name, { direction: 'top', offset: [0, -6] });
        dot.on('click', () => openStationDetail(st, hlOp, hlName));
        dot.addTo(dotLayer);

        if (!viewBounds.contains([lat, lng])) return;
        const pt = map.latLngToContainerPoint([lat, lng]);
        if (tryReserveBox(pt.x, pt.y, st.name, true)) {
          addStationLabel(lat, lng, st.name, hlColor, true, () => openStationDetail(st, hlOp, hlName));
        }
      });
    }

    // Priority 2: Enabled Nationwide Railway Map Layer stations (zoom-gated + viewport-culled)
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
        if (!viewBounds.contains([st.lat, st.lng])) continue;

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

      candidates.sort((a, b) => b.score - a.score);
      const maxLabels = zoom >= 13 ? 110 : zoom >= 11 ? 70 : 42;
      let renderedLabels = 0;

      for (const { st, isShinkansenSt } of candidates) {
        if (renderedLabels >= maxLabels) break;
        const pt = map.latLngToContainerPoint([st.lat, st.lng]);
        const stColor = isShinkansenSt && nationwideRailToggles?.shinkansen
          ? catColorMap.shinkansen
          : catColorMap[st.catGroup] || '#334155';

        if (tryReserveBox(pt.x, pt.y, st.name, false)) {
          renderedLabels += 1;
          const dot = L.circleMarker([st.lat, st.lng], {
            pane: 'railStationDotPane',
            radius: isShinkansenSt ? 4.2 : 3.2,
            color: stColor,
            weight: 2,
            fillColor: '#ffffff',
            fillOpacity: 1,
          });
          dot.on('click', () => openStationDetail(st));
          dot.addTo(dotLayer);

          addStationLabel(st.lat, st.lng, st.name, stColor, false, () => openStationDetail(st));
        }
      }
    }
  }, [selectedRailHighlight, anyNationwideRailOn, nationwideRailToggles, railStationsDataset]);

  // Re-render high-z station labels on highlight/layer/visibility change and map move/zoom
  useEffect(() => {
    renderRailStationLabels();
    const map = mapRef.current;
    if (!map) return;
    const onViewportChange = () => renderRailStationLabels();
    map.on('moveend', onViewportChange);
    map.on('zoomend', onViewportChange);
    return () => {
      map.off('moveend', onViewportChange);
      map.off('zoomend', onViewportChange);
    };
  }, [renderRailStationLabels, isVisible]);

  // Render Curated Gourmet Overlay
  useEffect(() => {
    const layer = gourmetLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showGourmet) return;

    (gourmetList || []).forEach((item) => {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) return;
      const name = pickLocalized(item.name, lang);
      const links = buildGourmetLinks(item);
      const detailKey = `gourmet_${item.id}`;
      detailRegistryRef.current.set(detailKey, { kind: 'gourmet', item });

      const icon = L.divIcon({
        className: 'jp-pin-hit',
        html: buildVectorPinHtml({
          type: 'gourmet',
          bg: item.hyakumeiten ? '#c2410c' : '#d97706',
          size: 24,
          label: item.tabelogScore ? String(item.tabelogScore.toFixed(2)) : '',
        }),
        iconSize: [64, 28],
        iconAnchor: [32, 14],
      });

      const popupHtml = `
        <div>
          <div class="jp-popup-title">${escapeHtml(name)}</div>
          <div class="jp-popup-sub">Tabelog ★ ${item.tabelogScore?.toFixed(2) || '-'} · ¥${Number(item.priceJpy || 0).toLocaleString()} · ${escapeHtml(item.area)}</div>
          <div style="font-size:11.5px;color:#334155;">${escapeHtml(pickLocalized(item.mustOrder, lang))}</div>
          <div class="jp-popup-detail-footer">
            <a href="${escapeHtml(links.tabelog)}" target="_blank" rel="noopener" style="font-size:11px;color:#c2410c;font-weight:700;text-decoration:none;">Tabelog ↗</a>
            <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
          </div>
        </div>
      `;
      L.marker([item.lat, item.lng], { icon, pane: 'gourmetPane' })
        .bindPopup(popupHtml)
        .addTo(layer);
    });
  }, [showGourmet, gourmetList, lang]);

  // Render EXIF Photo GPS Footprints on photoFootprintPane (468)
  useEffect(() => {
    const layer = photoFootprintLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const photos = trip?.photoFootprints || [];
    if (!showPhotos || photos.length === 0) return;

    photos.forEach((photo) => {
      if (!isValidLatLng(photo?.lat, photo?.lng)) return;
      const detailKey = `photo_${photo.id}`;
      detailRegistryRef.current.set(detailKey, { kind: 'photo', photo });

      const icon = L.divIcon({
        className: 'jp-svg-pin',
        html: buildVectorPinHtml({
          type: 'photo',
          bg: '#db2777',
          size: 26,
        }),
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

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

      L.marker([Number(photo.lat), Number(photo.lng)], { icon, pane: 'photoFootprintPane' })
        .bindPopup(popupHtml)
        .addTo(layer);
    });
  }, [showPhotos, trip?.photoFootprints, lang]);

  // Independent per-category OSM POI fetcher & layer renderer (dedicated layer + AbortController per category!)
  const refreshSingleOsmCategory = useCallback(async (category, enabled) => {
    const map = mapRef.current;
    const layer = osmLayersRef.current[category];
    if (!map || !layer) return;

    // Abort only THIS category's previous in-flight request
    osmControllersRef.current[category]?.abort();
    osmControllersRef.current[category] = null;

    if (!enabled) {
      layer.clearLayers();
      setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
      setOsmCountMap((prev) => ({ ...prev, [category]: null }));
      setOsmErrorMap((prev) => ({ ...prev, [category]: false }));
      if (!Object.values(osmTogglesRef.current).some(Boolean)) {
        setZoomWarning(false);
      }
      return;
    }

    const mapSize = map.getSize();
    if (!mapSize || mapSize.x < 40 || mapSize.y < 40) {
      setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
      return;
    }

    const minZoom = category === 'station' ? 11 : 12;
    if (map.getZoom() < minZoom) {
      layer.clearLayers();
      setZoomWarning(true);
      setOsmLoadingMap((prev) => ({ ...prev, [category]: false }));
      setOsmCountMap((prev) => ({ ...prev, [category]: null }));
      setOsmErrorMap((prev) => ({ ...prev, [category]: false }));
      return;
    }

    const anyNeedsZoom = OSM_CATEGORIES.some((cat) => {
      if (!osmTogglesRef.current[cat]) return false;
      return map.getZoom() < (cat === 'station' ? 11 : 12);
    });
    setZoomWarning(anyNeedsZoom);

    const controller = new AbortController();
    osmControllersRef.current[category] = controller;
    setOsmLoadingMap((prev) => ({ ...prev, [category]: true }));
    setOsmErrorMap((prev) => ({ ...prev, [category]: false }));

    const paneMap = {
      konbini: 'poiKonbiniPane',
      drugstore: 'poiDrugstorePane',
      cafe: 'poiCafePane',
      station: 'poiStationPane',
      toilet: 'poiToiletPane',
    };

    try {
      const bounds = map.getBounds();
      const { pois, failed } = await fetchOsmNearbyPoisWithStatus(category, bounds, controller.signal);
      if (controller.signal.aborted) return;

      if (failed) {
        setOsmErrorMap((prev) => ({ ...prev, [category]: true }));
        setOsmCountMap((prev) => ({ ...prev, [category]: null }));
        return;
      }

      layer.clearLayers();
      const validPois = (pois || []).filter((poi) => isValidLatLng(poi?.lat, poi?.lng));
      const paneName = paneMap[category] || 'poiKonbiniPane';
      const renderSinglePoi = (poi) => {
        const spec = buildOsmPoiPinSpec(poi);
        const icon = L.divIcon({
          className: 'jp-pin-hit',
          html: spec.html,
          iconSize: spec.iconSize,
          iconAnchor: spec.iconAnchor,
        });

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

        L.marker([poi.lat, poi.lng], {
          icon,
          pane: paneName,
        })
          .bindPopup(popupHtml, { maxWidth: 280 })
          .addTo(layer);
      };

      const currZoom = map.getZoom();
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
              const clusterIcon = L.divIcon({
                className: 'jp-pin-hit',
                html: `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="${color}" fill-opacity="0.92" stroke="#ffffff" stroke-width="2.2"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="11" font-weight="800" font-family="system-ui,sans-serif">${label}</text></svg>`,
                iconSize: [size, size],
                iconAnchor: [size / 2, size / 2],
              });
              const cm = L.marker([cLat, cLng], { icon: clusterIcon, pane: paneName });
              cm.on('click', () => {
                const expZoom = Math.min(16, index.getClusterExpansionZoom(feat.properties.cluster_id));
                safeFlyTo(cLat, cLng, expZoom, { duration: 0.4 });
              });
              cm.addTo(layer);
            } else {
              const poi = validPois[feat.properties.idx];
              if (poi) renderSinglePoi(poi);
            }
          });
        }
      }

      if (!didCluster) {
        validPois.forEach(renderSinglePoi);
      }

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
  }, [safeFlyTo]);

  refreshSingleOsmCategoryRef.current = refreshSingleOsmCategory;

  const handleZoomForOsm = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    safeFlyTo(center.lat, center.lng, 14, { duration: 0.45 });
  }, [safeFlyTo]);

  // Independent effect for each of the 5 OSM categories so toggling 1 never triggers the other 4
  useEffect(() => {
    refreshSingleOsmCategory('konbini', osmToggles.konbini);
  }, [osmToggles.konbini, refreshSingleOsmCategory]);

  useEffect(() => {
    refreshSingleOsmCategory('drugstore', osmToggles.drugstore);
  }, [osmToggles.drugstore, refreshSingleOsmCategory]);

  useEffect(() => {
    refreshSingleOsmCategory('cafe', osmToggles.cafe);
  }, [osmToggles.cafe, refreshSingleOsmCategory]);

  useEffect(() => {
    refreshSingleOsmCategory('station', osmToggles.station);
  }, [osmToggles.station, refreshSingleOsmCategory]);

  useEffect(() => {
    refreshSingleOsmCategory('toilet', osmToggles.toilet);
  }, [osmToggles.toilet, refreshSingleOsmCategory]);

  // Refresh active OSM layers independently on map pan/zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onMoveEnd = () => {
      const current = osmTogglesRef.current;
      OSM_CATEGORIES.forEach((cat) => {
        if (current[cat]) {
          refreshSingleOsmCategory(cat, true);
        }
      });
    };
    map.on('moveend', onMoveEnd);
    return () => map.off('moveend', onMoveEnd);
  }, [refreshSingleOsmCategory]);

  // Render Measure Ruler
  useEffect(() => {
    const layer = measureLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!measurePoints.length) return;

    if (measurePoints.length >= 2) {
      L.polyline(measurePoints, {
        pane: 'measurePane',
        color: '#0f172a',
        weight: 3,
        dashArray: '6, 5',
      }).addTo(layer);
    }

    measurePoints.forEach((pt, idx) => {
      L.circleMarker(pt, {
        pane: 'measurePane',
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#0d9468' : '#0b5cab',
        fillOpacity: 1,
      }).addTo(layer);
    });
  }, [measurePoints]);

  // Render Imported KML/KMZ/GPX Tracks
  useEffect(() => {
    const layer = importedTracksLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const tracks = trip?.importedTracks || [];
    tracks.forEach((trk) => {
      if (!Array.isArray(trk?.points) || trk.points.length < 2) return;
      const line = L.polyline(trk.points, {
        pane: 'routePane',
        color: trk.color || '#0ea5e9',
        weight: 4,
        opacity: 0.9,
        dashArray: '8, 5',
      });
      line.bindTooltip(`${escapeHtml(trk.name || 'Track')} · ${trk.distanceKm || 0} km`, {
        sticky: true,
      });
      line.addTo(layer);
    });
  }, [trip?.importedTracks, lang]);

  const totalMeasureKm = measurePoints.reduce((acc, pt, idx) => {
    if (idx === 0) return 0;
    return acc + haversineKm(measurePoints[idx - 1], pt);
  }, 0);

  const fitBoundsScope = (onlyVisible) => {
    const map = mapRef.current;
    if (!map) return;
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
        if (userMarkerRef.current) {
          map.removeLayer(userMarkerRef.current);
        }
        userMarkerRef.current = L.circleMarker([latitude, longitude], {
          pane: 'measurePane',
          radius: 7,
          color: '#ffffff',
          weight: 2.5,
          fillColor: '#0b5cab',
          fillOpacity: 1,
        }).addTo(map);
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
      <div ref={containerRef} className="map-container" id="japan-leaflet-map" />

      {/* Top Floating Controls */}
      <div className="map-toolbar">
        <div className="map-toolbar-group">
          <button
            type="button"
            id="map-layers-btn"
            className={`map-pill ${layersOpen ? 'active' : ''}`}
            onClick={() => setLayersOpen((v) => !v)}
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

      {/* Layers Popover: Basemap + Independent Per-Day Layers + Nationwide Rail + 5 Distinct OSM Layers */}
      {layersOpen && (
        <div className="map-layers-popover" id="map-layers-popover">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 12 }}>{t(lang, 'map.basemap')}</strong>
            <button type="button" className="btn btn-xs" onClick={() => setLayersOpen(false)}>
              <X size={12} />
            </button>
          </div>
          <div className="pill-row">
            {[
              { id: 'osm', key: 'map.basemapOsm' },
              { id: 'gsi', key: 'map.basemapGsi' },
              { id: 'carto', key: 'map.basemapCarto' },
            ].map((bm) => (
              <button
                key={bm.id}
                type="button"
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
          {OSM_LAYER_META.map((ov) => (
            <label
              key={ov.id}
              style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                id={`osm-toggle-${ov.id}`}
                checked={osmToggles[ov.id]}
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
      )}

      {/* Interactive Day Layer Legend (Click any Day chip to toggle that Day's Layer directly) */}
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
    </div>
  );
}
