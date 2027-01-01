import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
import { buildGourmetLinks } from '../data/gourmetData';
import { matchCityCoords } from '../data/japanCities';
import { getDayColor } from '../data/seedTrips';
import { fetchStationPlatformsAndLines, type OsmPoi } from '../services/osmPoiApi';
import { buildLegCacheKey } from '../services/routingApi';
import type { LangCode } from '../types/travel';
import { formatMoney } from '../utils/currency';
import { escapeHtml, haversineKm } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import { buildNumberedStopPinHtml, buildVectorPinHtml } from '../utils/mapPinIcons';
import {
  EMPTY_FC,
  buildImportedTracksGeoJson,
  buildItineraryRoutesGeoJson,
  buildMeasureGeoJson,
  buildNationwideRailGeoJson,
  buildRailHighlightGeoJson,
  buildVisitedCountriesGeoJson,
  getMapStyle,
  isValidLatLng,
  type BasemapId,
} from '../utils/mapStyleBuilder';
import { parseFormattedNoteLines } from '../utils/noteFormatter';
import {
  buildTripReplayWaypoints,
  loadWorldCountriesGeoJson,
  type WorldCountriesGeoJson,
} from '../utils/passportEngine';
import MapOverlayControls from './map/MapOverlayControls';
import {
  OSM_CATEGORIES,
  isWebglSupported,
  loadMapLibre,
  type MapLibreNamespace,
} from './map/mapConstants';
import {
  createMarkerElement,
  ensureCustomSourcesAndLayers,
  removeMarkerList,
  setGeoJsonSource,
} from './map/mapLayersSetup';
import { buildStationPopupHtml } from './map/mapPopupBuilders';
import type {
  FitBoundsOptions,
  FlyToOptions,
  JapanMapCanvasProps,
  MapDetailPayload,
  MapSharedRefs,
  OpenDetailPopupFn,
  PendingViewport,
} from './map/mapTypes';
import { useAviationMapLayers } from './map/useAviationMapLayers';
import { useOsmFacilityLayers } from './map/useOsmFacilityLayers';
import { useRailStationLabels } from './map/useRailStationLabels';

const TripReplayOverlay = lazy(() => import('./TripReplayOverlay'));

export type { JapanMapCanvasProps, MapAdsbStatusPayload, MapDetailPayload, RailHighlightPayload } from './map/mapTypes';

interface StopMarkerMeta {
  el: HTMLDivElement;
  dayNumber: number;
  order: number;
  category: string;
  bg: string;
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
  resolvedTheme = 'light',
}: JapanMapCanvasProps) {
  const replayWaypoints = useMemo(() => buildTripReplayWaypoints(trip ?? undefined), [trip]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreglRef = useRef<MapLibreNamespace | null>(null);
  const styleReadyRef = useRef(false);
  const fallbackAttemptedRef = useRef(false);
  const activePopupRef = useRef<Popup | null>(null);

  const stopMarkersRef = useRef<Marker[]>([]);
  const stopMetaByIdRef = useRef<Map<string, StopMarkerMeta>>(new Map());
  const gourmetMarkersRef = useRef<Marker[]>([]);
  const photoMarkersRef = useRef<Marker[]>([]);
  const worldCountriesFcRef = useRef<WorldCountriesGeoJson | null>(null);
  const visitedCountriesFcRef = useRef<GeoJSON.FeatureCollection>(EMPTY_FC);
  const globeModeRef = useRef(globeMode);
  globeModeRef.current = globeMode;

  const detailRegistryRef = useRef<Map<string, MapDetailPayload>>(new Map());
  const pendingViewportRef = useRef<PendingViewport | null>(null);
  const userLocationFcRef = useRef<GeoJSON.FeatureCollection>(EMPTY_FC);

  const onOpenDetailRef = useRef(onOpenDetail);
  const onSelectStopRef = useRef(onSelectStop);
  const onVisibleDayIndicesChangeRef = useRef(onVisibleDayIndicesChange);
  const pickModeRef = useRef(pickMode);
  const onPickCoordsRef = useRef(onPickCoords);
  const measureModeRef = useRef(false);
  const langRef = useRef<LangCode>(lang);
  const initialBasemap: BasemapId = resolvedTheme === 'dark' ? 'carto-dark' : 'openfreemap';
  const basemapRef = useRef<BasemapId>(initialBasemap);
  const lastAppliedBasemapRef = useRef<BasemapId>(initialBasemap);
  const userPickedBasemapRef = useRef(false);

  onOpenDetailRef.current = onOpenDetail;
  onSelectStopRef.current = onSelectStop;
  onVisibleDayIndicesChangeRef.current = onVisibleDayIndicesChange;
  pickModeRef.current = pickMode;
  onPickCoordsRef.current = onPickCoords;
  langRef.current = lang;

  const sharedRefs = useMemo<MapSharedRefs>(
    () => ({
      mapRef,
      maplibreglRef,
      containerRef,
      styleReadyRef,
      detailRegistryRef,
      pickModeRef,
      measureModeRef,
      langRef,
      onOpenDetailRef,
    }),
    [],
  );

  const [mapReady, setMapReady] = useState(false);
  const [mapNonce, setMapNonce] = useState(0);
  const [webglError, setWebglError] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [basemap, setBasemap] = useState<BasemapId>(initialBasemap);
  const [view3d, setView3d] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [visibleDayIds, setVisibleDayIds] = useState<Record<string, boolean>>({});
  const [showGourmet, setShowGourmet] = useState(false);
  const [showPhotos, setShowPhotos] = useState(true);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<Array<[number, number]>>([]);
  const [geoMessage, setGeoMessage] = useState('');

  basemapRef.current = basemap;
  measureModeRef.current = measureMode;

  useEffect(() => {
    if (userPickedBasemapRef.current) return;
    const autoTarget: BasemapId = resolvedTheme === 'dark' ? 'carto-dark' : 'openfreemap';
    setBasemap((prev) => (prev === autoTarget ? prev : autoTarget));
  }, [resolvedTheme]);

  const syncAllVectorSourcesRef = useRef<() => void>(() => {});
  const cleanupSubLayersRef = useRef<() => void>(() => {});

  // Sync visibleDayIds when user switches left Day filter tab
  useEffect(() => {
    const days = trip?.days || [];
    if (!days.length) return;
    if (activeDayIndex >= 0 && days[activeDayIndex]) {
      const next: Record<string, boolean> = {};
      days.forEach((d, idx) => {
        next[d.id] = idx === activeDayIndex;
      });
      setVisibleDayIds(next);
    } else {
      const next: Record<string, boolean> = {};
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
    const indices: number[] = [];
    days.forEach((d, idx) => {
      if (visibleDayIds[d.id] !== false) indices.push(idx);
    });
    onVisibleDayIndicesChangeRef.current?.(indices);
  }, [trip?.id, trip?.days?.length, visibleDayIds]);

  const openDetailPopup: OpenDetailPopupFn = useCallback(
    (lngLat, html, detailKey = '', isStationPoi = false, poiObj: OsmPoi | null = null) => {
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

      const bindDetailBtn = (): void => {
        const el = popup.getElement();
        if (!el || !detailKey) return;
        const btn = el.querySelector<HTMLButtonElement>('.jp-popup-detail-btn');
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
        if (payload && payload.kind === 'osm' && !payload.stationInfo) {
          void fetchStationPlatformsAndLines(poiObj).then((info) => {
            const updated: MapDetailPayload = { ...payload, stationInfo: info };
            detailRegistryRef.current.set(detailKey, updated);
            if (activePopupRef.current === popup && popup.isOpen()) {
              popup.setHTML(
                buildStationPopupHtml(poiObj, detailKey, langRef.current, info, false),
              );
              bindDetailBtn();
            }
          });
        }
      }
    },
    [],
  );

  const safeFlyTo = useCallback(
    (lat: number, lng: number, zoom = 15, options: FlyToOptions = {}) => {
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
            : Math.round((Number.isFinite(options.duration) ? Number(options.duration) : 0.5) * 1000);
        map.flyTo({ center: [nLng, nLat], zoom: nZoom, duration: durationMs });
      } catch {
        try {
          map.jumpTo({ center: [nLng, nLat], zoom: nZoom });
        } catch {
          // Ignore fallback error
        }
      }
    },
    [],
  );

  const safeFitBounds = useCallback(
    (rawPoints: Array<[number, number]>, options: FitBoundsOptions = {}) => {
      const map = mapRef.current;
      const maplibregl = maplibreglRef.current;
      const container = containerRef.current;
      if (!map || !maplibregl || !container) return;

      const validPts = (rawPoints || [])
        .map((pt): [number, number] | null =>
          Array.isArray(pt) ? [Number(pt[0]), Number(pt[1])] : null,
        )
        .filter((pt): pt is [number, number] => Boolean(pt && isValidLatLng(pt[0], pt[1])));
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
          ? {
              top: options.padding[0],
              bottom: options.padding[0],
              left: options.padding[1],
              right: options.padding[1],
            }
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

  const applyGlobeCamera = useCallback((map: MapLibreMap | null, animate = true) => {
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

  // Modular map hooks: Rail labels, 12-category OSM facilities, and Aviation layers
  const {
    railDataset,
    loadingNationwideRail,
    renderRailStationLabelsRef,
    cleanupRailMarkers,
  } = useRailStationLabels({
    refs: sharedRefs,
    mapReady,
    isVisible,
    nationwideRailToggles,
    selectedRailHighlight,
    safeFitBounds,
  });

  const {
    osmToggles,
    setOsmToggle,
    osmLoadingMap,
    osmCountMap,
    osmErrorMap,
    isAnyOsmLoading,
    zoomWarning,
    clusterPois,
    setClusterPoisAndRefresh,
    refreshSingleOsmCategory,
    refreshSingleOsmCategoryRef,
    osmTogglesRef,
    cleanupOsmLayers,
  } = useOsmFacilityLayers({
    refs: sharedRefs,
    mapReady,
    safeFlyTo,
    openDetailPopup,
  });

  const {
    airportVisibleCount,
    adsbVisibleCount,
    flightArcsFcRef,
    refreshGlobalAirportsLayer,
    refreshAdsbRadarLayer,
    showGlobalAirportsRef,
    showAdsbRadarRef,
    cleanupAviationLayers,
  } = useAviationMapLayers({
    refs: sharedRefs,
    mapReady,
    isVisible,
    flights: trip?.flights || [],
    showFlightArcs,
    previewFlightArc,
    showGlobalAirports,
    showAdsbRadar,
    adsbRefreshNonce,
    onAdsbStatusChange,
    openDetailPopup,
  });

  cleanupSubLayersRef.current = () => {
    cleanupOsmLayers();
    cleanupAviationLayers();
    cleanupRailMarkers();
  };

  // Initialize MapLibre GL JS engine (single engine, lazy loaded)
  useEffect(() => {
    if (!containerRef.current) return undefined;
    if (!isWebglSupported()) {
      setWebglError(true);
      return undefined;
    }

    let cancelled = false;
    let map: MapLibreMap | null = null;
    let ro: ResizeObserver | null = null;
    let canvasEl: HTMLCanvasElement | null = null;
    let onContextLost: ((ev: Event) => void) | null = null;
    let onContextRestored: (() => void) | null = null;

    setWebglError(false);
    setWebglLost(false);
    styleReadyRef.current = false;
    fallbackAttemptedRef.current = false;

    loadMapLibre()
      .then((maplibregl) => {
        if (cancelled || !containerRef.current) return;
        maplibreglRef.current = maplibregl;

        const instance = new maplibregl.Map({
          container: containerRef.current,
          style: getMapStyle(basemapRef.current),
          center: [139.7671, 35.6812],
          zoom: 11.5,
          pitch: 0,
          bearing: 0,
          attributionControl: {},
        });
        map = instance;

        instance.addControl(
          new maplibregl.NavigationControl({ visualizePitch: true }),
          'bottom-right',
        );

        const bindLineInteractions = (): void => {
          const lineLayers = [
            'jp-nationwide-rail-solid',
            'jp-nationwide-rail-shinkansen',
            'jp-flight-arcs',
            'jp-itinerary-routes-solid',
            'jp-itinerary-routes-dashed',
            'jp-imported-tracks',
          ];
          lineLayers.forEach((layerId) => {
            if (!instance.getLayer(layerId)) return;
            instance.on('mouseenter', layerId, () => {
              if (!pickModeRef.current && !measureModeRef.current) {
                instance.getCanvas().style.cursor = 'pointer';
              }
            });
            instance.on('mouseleave', layerId, () => {
              if (!pickModeRef.current && !measureModeRef.current) {
                instance.getCanvas().style.cursor = '';
              }
            });
            instance.on('click', layerId, (ev) => {
              if (pickModeRef.current || measureModeRef.current) return;
              const feat = ev.features?.[0];
              if (!feat) return;
              const p = (feat.properties || {}) as Record<string, unknown>;
              let html = '';
              if (layerId.startsWith('jp-nationwide-rail')) {
                html = `
                  <div>
                    <div class="jp-popup-title">${escapeHtml(String(p.name || ''))}</div>
                    <div class="jp-popup-sub">${escapeHtml(String(p.operator || ''))} · ${escapeHtml(t(langRef.current, `rail.cat.${String(p.catGroup || 'jr')}`))}</div>
                    <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(String(p.stations || 0))} ${escapeHtml(t(langRef.current, 'rail.stationsUnit'))} · ${escapeHtml(String(p.km || 0))} km</div>
                  </div>
                `;
              } else if (layerId === 'jp-imported-tracks') {
                html = `
                  <div>
                    <div class="jp-popup-title">${escapeHtml(String(p.name || 'Track'))}</div>
                    <div class="jp-popup-sub">${escapeHtml(String(p.distanceKm || 0))} km</div>
                  </div>
                `;
              } else {
                html = `<div style="font-weight:700;font-size:12px;">${escapeHtml(String(p.label || ''))}</div>`;
              }
              openDetailPopup(ev.lngLat, html);
            });
          });
        };

        instance.on('style.load', () => {
          ensureCustomSourcesAndLayers(instance);
          if (typeof instance.setProjection === 'function') {
            try {
              instance.setProjection({ type: globeModeRef.current ? 'globe' : 'mercator' });
            } catch {
              // Ignore styles incompatible with globe projection
            }
          }
          styleReadyRef.current = true;
          syncAllVectorSourcesRef.current();
          bindLineInteractions();
        });

        instance.on('error', () => {
          // If OpenFreeMap remote style fails (e.g. offline/blocked), fall back once to OSM raster
          if (
            !styleReadyRef.current &&
            (basemapRef.current === 'openfreemap' || basemapRef.current === 'carto-dark') &&
            !fallbackAttemptedRef.current
          ) {
            fallbackAttemptedRef.current = true;
            setBasemap('osm');
          }
        });

        instance.on('click', (e) => {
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

        canvasEl = instance.getCanvas();
        onContextLost = (ev: Event) => {
          ev.preventDefault();
          setWebglLost(true);
        };
        onContextRestored = () => {
          setWebglLost(false);
          try {
            instance.resize();
            ensureCustomSourcesAndLayers(instance);
            syncAllVectorSourcesRef.current();
          } catch {
            // Ignore
          }
        };
        canvasEl.addEventListener('webglcontextlost', onContextLost, false);
        canvasEl.addEventListener('webglcontextrestored', onContextRestored, false);

        mapRef.current = instance;
        setMapReady(true);

        ro = new ResizeObserver(() => {
          if (!mapRef.current) return;
          try {
            mapRef.current.resize();
            flushPendingViewportRef.current();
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
      cleanupSubLayersRef.current();
      removeMarkerList(stopMarkersRef);
      removeMarkerList(gourmetMarkersRef);
      removeMarkerList(photoMarkersRef);
      if (activePopupRef.current) {
        try {
          activePopupRef.current.remove();
        } catch {
          // Ignore
        }
        activePopupRef.current = null;
      }
      if (canvasEl && onContextLost) canvasEl.removeEventListener('webglcontextlost', onContextLost);
      if (canvasEl && onContextRestored) {
        canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      }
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
        if (current[cat]) void refreshSingleOsmCategoryRef.current(cat, true);
      });
      renderRailStationLabelsRef.current();
    }, 150);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(id);
    };
  }, [
    isVisible,
    mapReady,
    flushPendingViewport,
    osmTogglesRef,
    refreshSingleOsmCategoryRef,
    renderRailStationLabelsRef,
  ]);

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
    if (lastAppliedBasemapRef.current === basemap) return;
    lastAppliedBasemapRef.current = basemap;
    styleReadyRef.current = false;
    map.setStyle(getMapStyle(basemap));
  }, [basemap, mapReady]);

  // Sync ALL GeoJSON GPU vector sources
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

    const applyVisited = (fc: GeoJSON.FeatureCollection): void => {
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

    const renderWith = (worldFc: WorldCountriesGeoJson): void => {
      applyVisited(
        buildVisitedCountriesGeoJson(worldFc, visitedCountryCodes, plannedCountryCodes),
      );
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

  // Fit bounds when trip / visibleDayIds changes
  useEffect(() => {
    if (!mapReady) return;
    const boundsPoints: Array<[number, number]> = [];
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

        const stopName = pickLocalized(stop.name, lang);
        const estHkd = stop.estJpy
          ? ` · ${formatMoney(stop.estJpy / (ratesFromHkd?.JPY || 19.65), 'HKD')}`
          : '';
        const popupNoteLines = parseFormattedNoteLines(stop.notes).slice(0, 2);
        const popupHighlightLines = parseFormattedNoteLines(stop.highlights).slice(0, 1);
        const popupNotesHtml = popupNoteLines.length
          ? `<div style="font-size:11.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:2px;">${popupNoteLines.map((ln) => `<div>${escapeHtml(ln.text)}</div>`).join('')}</div>`
          : '';
        const popupHighlightHtml = popupHighlightLines.length
          ? `<div style="font-size:11px;color:var(--warn-amber-text);background:var(--warn-amber-bg);border:1px solid var(--warn-amber-border);border-radius:5px;padding:3px 6px;margin-top:4px;">${escapeHtml(popupHighlightLines[0].raw.startsWith('📸') ? popupHighlightLines[0].raw : `📸 ${popupHighlightLines[0].raw}`)}</div>`
          : '';
        const popupHtml = `
          <div>
            <div class="jp-popup-title">${escapeHtml(stopName)}</div>
            <div class="jp-popup-sub">Day ${dIdx + 1} #${sIdx + 1} · ${escapeHtml(stop.time || '--:--')} · ${escapeHtml(t(lang, `itinerary.cat.${stop.category || 'sight'}`))}${escapeHtml(estHkd)}</div>
            ${popupNotesHtml}
            ${popupHighlightHtml}
            <div class="jp-popup-detail-footer">
              <a href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}" target="_blank" rel="noopener" style="font-size:11px;color:var(--accent-text);font-weight:700;text-decoration:none;">Google Maps ↗</a>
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
      const shortName =
        Array.from(name.trim()).slice(0, 8).join('') + (Array.from(name.trim()).length > 8 ? '…' : '');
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
            <span style="display:inline-block;padding:1px 7px;border-radius:999px;background:${needRes ? 'var(--danger-red-bg-hover)' : 'var(--live-green-bg-strong)'};color:${needRes ? 'var(--danger-red-text)' : 'var(--live-green-text)'};font-size:10.5px;font-weight:800;">${escapeHtml(resFullLabel)}</span>
          </div>
          <div class="jp-popup-sub">Tabelog ★ ${item.tabelogScore?.toFixed(2) || '-'} · ¥${Number(item.priceJpy || 0).toLocaleString()} · ${escapeHtml(item.area || '')}</div>
          <div style="font-size:11.5px;color:var(--text-secondary);">${escapeHtml(pickLocalized(item.mustOrder, lang))}</div>
          <div class="jp-popup-detail-footer">
            <a href="${escapeHtml(links.tabelog)}" target="_blank" rel="noopener" style="font-size:11px;color:var(--orange-text);font-weight:700;text-decoration:none;">Tabelog ↗</a>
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

      const rawDayIdx = photo.dayIndex;
      const subParts = [
        typeof rawDayIdx === 'number' ? `Day ${rawDayIdx + 1}` : '',
        photo.takenAt ? photo.takenAt.replace('T', ' ').slice(0, 16) : '',
      ].filter(Boolean);

      const popupHtml = `
        <div>
          <div class="jp-popup-title">${escapeHtml(photo.name || 'Photo')}</div>
          <div class="jp-popup-sub">${escapeHtml(subParts.join(' · ') || 'EXIF GPS')}</div>
          <div class="jp-popup-detail-footer">
            <span style="font-size:10px;color:var(--text-muted);">EXIF Local</span>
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

  // Refresh dynamic viewport-driven layers on moveend
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return undefined;
    const onMoveEnd = (): void => {
      const current = osmTogglesRef.current;
      OSM_CATEGORIES.forEach((cat) => {
        if (current[cat]) void refreshSingleOsmCategory(cat, true);
      });
      if (showGlobalAirportsRef.current) {
        void refreshGlobalAirportsLayer();
      }
      if (showAdsbRadarRef.current) {
        void refreshAdsbRadarLayer(false);
      }
    };
    map.on('moveend', onMoveEnd);
    return () => {
      map.off('moveend', onMoveEnd);
    };
  }, [
    mapReady,
    osmTogglesRef,
    showGlobalAirportsRef,
    showAdsbRadarRef,
    refreshSingleOsmCategory,
    refreshGlobalAirportsLayer,
    refreshAdsbRadarLayer,
  ]);

  const handleZoomForOsm = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const center = map.getCenter();
    safeFlyTo(center.lat, center.lng, 14, { duration: 0.45 });
  }, [safeFlyTo]);

  const handleToggle3d = (): void => {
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

  const fitBoundsScope = (onlyVisible: boolean): void => {
    const pts: Array<[number, number]> = [];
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

  const handleLocateMe = (): void => {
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
        const fc: GeoJSON.FeatureCollection = {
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

  const toggleDayVisibility = (dayId: string): void => {
    setVisibleDayIds((prev) => ({
      ...prev,
      [dayId]: prev[dayId] === false,
    }));
  };

  const setAllDaysVisibility = (on: boolean): void => {
    const next: Record<string, boolean> = {};
    days.forEach((d) => {
      next[d.id] = on;
    });
    setVisibleDayIds(next);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} className="map-container" id="japan-map-canvas" />

      <MapOverlayControls
        lang={lang}
        days={days}
        photoFootprintCount={(trip?.photoFootprints || []).length}
        replayWaypointCount={replayWaypoints.length}
        webglError={webglError}
        webglLost={webglLost}
        onReloadWebgl={() => setMapNonce((n) => n + 1)}
        layersOpen={layersOpen}
        onToggleLayersOpen={() => {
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
        onCloseLayers={() => setLayersOpen(false)}
        isPartialDays={isPartialDays}
        onFitBoundsScope={fitBoundsScope}
        onOpenRailTab={onOpenRailTab}
        replayActive={replayActive}
        onToggleReplay={onToggleReplay}
        globeMode={globeMode}
        onToggleGlobeMode={onToggleGlobeMode}
        view3d={view3d}
        onToggle3d={handleToggle3d}
        onLocateMe={handleLocateMe}
        measureMode={measureMode}
        onToggleMeasureMode={() => {
          setMeasureMode((m) => !m);
          if (measureMode) setMeasurePoints([]);
        }}
        totalMeasureKm={totalMeasureKm}
        onClearMeasure={() => {
          setMeasurePoints([]);
          setMeasureMode(false);
        }}
        basemap={basemap}
        onSelectBasemap={(nextBm) => {
          userPickedBasemapRef.current = true;
          setBasemap(nextBm);
        }}
        visibleDayIds={visibleDayIds}
        onToggleDayVisibility={toggleDayVisibility}
        onSetAllDaysVisibility={setAllDaysVisibility}
        nationwideRailToggles={nationwideRailToggles}
        onToggleNationwideRailLayer={onToggleNationwideRailLayer}
        onSetAllNationwideRailLayers={onSetAllNationwideRailLayers}
        loadingNationwideRail={loadingNationwideRail}
        showGourmet={showGourmet}
        onToggleGourmet={setShowGourmet}
        showPhotos={showPhotos}
        onTogglePhotos={setShowPhotos}
        showGlobalAirports={showGlobalAirports}
        onToggleGlobalAirports={onToggleGlobalAirports}
        airportVisibleCount={airportVisibleCount}
        showFlightArcs={showFlightArcs}
        onToggleFlightArcs={onToggleFlightArcs}
        showAdsbRadar={showAdsbRadar}
        onToggleAdsbRadar={onToggleAdsbRadar}
        adsbVisibleCount={adsbVisibleCount}
        showVisitedCountries={showVisitedCountries}
        onToggleVisitedCountries={onToggleVisitedCountries}
        visitedCountryCount={visitedCountryCodes.length}
        clusterPois={clusterPois}
        onToggleClusterPois={setClusterPoisAndRefresh}
        zoomWarning={zoomWarning}
        onZoomForOsm={handleZoomForOsm}
        osmToggles={osmToggles}
        onSetOsmToggle={setOsmToggle}
        osmLoadingMap={osmLoadingMap}
        osmErrorMap={osmErrorMap}
        osmCountMap={osmCountMap}
        onRetryOsmCategory={(cat) => void refreshSingleOsmCategory(cat, true)}
        isAnyOsmLoading={isAnyOsmLoading}
        pickMode={pickMode}
        onCancelPick={onCancelPick}
        geoMessage={geoMessage}
      />

      {replayActive && replayWaypoints.length > 0 && (
        <Suspense fallback={null}>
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
                  bearing: (((wp.dayNumber || 1) * 16) % 50) - 25,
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
        </Suspense>
      )}
    </div>
  );
}
