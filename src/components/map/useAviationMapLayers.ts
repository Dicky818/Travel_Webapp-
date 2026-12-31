import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { Marker } from 'maplibre-gl';
import {
  buildAirportBoardLinks,
  getAirportByCode,
  loadGlobalAirports,
  queryAirportsInBounds,
  type AirportStore,
} from '../../services/airportService';
import { fetchLiveAdsbAircraftInBounds } from '../../services/aviationApi';
import type { FlightRecord } from '../../types/travel';
import { escapeHtml, haversineKm } from '../../utils/geo';
import { t } from '../../utils/i18n';
import { buildAirportPinSpec, buildLiveAircraftPinSpec } from '../../utils/mapPinIcons';
import {
  EMPTY_FC,
  buildFlightArcsGeoJson,
  isValidLatLng,
  type FlightArcInput,
} from '../../utils/mapStyleBuilder';
import { extractAirportIata } from './mapConstants';
import { createMarkerElement, removeMarkerList, setGeoJsonSource } from './mapLayersSetup';
import type { MapAdsbStatusPayload, MapSharedRefs, OpenDetailPopupFn } from './mapTypes';

interface UseAviationMapLayersParams {
  refs: MapSharedRefs;
  mapReady: boolean;
  isVisible: boolean;
  flights: FlightRecord[];
  showFlightArcs: boolean;
  previewFlightArc: FlightArcInput | null;
  showGlobalAirports: boolean;
  showAdsbRadar: boolean;
  adsbRefreshNonce: number;
  onAdsbStatusChange?: (status: MapAdsbStatusPayload) => void;
  openDetailPopup: OpenDetailPopupFn;
}

export interface UseAviationMapLayersReturn {
  airportVisibleCount: number | null;
  adsbVisibleCount: number | null;
  flightArcsFcRef: MutableRefObject<GeoJSON.FeatureCollection>;
  refreshGlobalAirportsLayer: () => Promise<void>;
  refreshAdsbRadarLayer: (force?: boolean) => Promise<void>;
  showGlobalAirportsRef: MutableRefObject<boolean>;
  showAdsbRadarRef: MutableRefObject<boolean>;
  cleanupAviationLayers: () => void;
}

export function useAviationMapLayers({
  refs,
  mapReady,
  isVisible,
  flights,
  showFlightArcs,
  previewFlightArc,
  showGlobalAirports,
  showAdsbRadar,
  adsbRefreshNonce,
  onAdsbStatusChange,
  openDetailPopup,
}: UseAviationMapLayersParams): UseAviationMapLayersReturn {
  const [airportVisibleCount, setAirportVisibleCount] = useState<number | null>(null);
  const [adsbVisibleCount, setAdsbVisibleCount] = useState<number | null>(null);

  const airportMarkersRef = useRef<Marker[]>([]);
  const airportStoreRef = useRef<AirportStore | null>(null);
  const showGlobalAirportsRef = useRef(showGlobalAirports);
  showGlobalAirportsRef.current = showGlobalAirports;

  const adsbMarkersRef = useRef<Marker[]>([]);
  const adsbControllerRef = useRef<AbortController | null>(null);
  const showAdsbRadarRef = useRef(showAdsbRadar);
  showAdsbRadarRef.current = showAdsbRadar;
  const onAdsbStatusChangeRef = useRef(onAdsbStatusChange);
  onAdsbStatusChangeRef.current = onAdsbStatusChange;

  const flightArcsFcRef = useRef<GeoJSON.FeatureCollection>(EMPTY_FC);

  // Sync Great-Circle Flight Arcs (trip.flights + live adsbdb preview route)
  useEffect(() => {
    if (!mapReady) return undefined;
    let active = true;

    const applyArcs = (fc: GeoJSON.FeatureCollection): void => {
      if (!active) return;
      flightArcsFcRef.current = fc;
      if (refs.styleReadyRef.current) {
        setGeoJsonSource(refs.mapRef.current, 'jp-flight-arcs', fc);
      }
    };

    if (!showFlightArcs) {
      applyArcs(EMPTY_FC);
      return () => {
        active = false;
      };
    }

    const flightPairs = (flights || [])
      .map((fl) => ({
        fl,
        fromIata: extractAirportIata(fl.from ?? fl.dep ?? fl.depIata),
        toIata: extractAirportIata(fl.to ?? fl.arr ?? fl.arrIata),
      }))
      .filter((p) => p.fromIata && p.toIata && p.fromIata !== p.toIata);

    const buildAndSet = (store: AirportStore | null): void => {
      const arcs: FlightArcInput[] = [];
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
  }, [refs, showFlightArcs, flights, previewFlightArc, mapReady]);

  // Global Airports SVG Markers Layer (lazy-loaded 5,300+ commercial airports, zIndex 23)
  const refreshGlobalAirportsLayer = useCallback(async () => {
    const map = refs.mapRef.current;
    const maplibregl = refs.maplibreglRef.current;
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
    if (!showGlobalAirportsRef.current || refs.mapRef.current !== map) return;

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
    const activeLang = refs.langRef.current;

    visibleAirports.forEach((ap) => {
      if (!isValidLatLng(ap.lat, ap.lng)) return;
      const spec = buildAirportPinSpec(ap);
      const el = createMarkerElement(spec.html, spec.iconSize[0], spec.iconSize[1], 23);
      const detailKey = `airport_${ap.iata}`;
      refs.detailRegistryRef.current.set(detailKey, { kind: 'airport', airport: ap });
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
        if (refs.pickModeRef.current || refs.measureModeRef.current) return;
        openDetailPopup([ap.lng, ap.lat], popupHtml, detailKey);
      });

      airportMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([ap.lng, ap.lat])
          .addTo(map),
      );
    });
  }, [refs, openDetailPopup]);

  useEffect(() => {
    if (!mapReady) return;
    void refreshGlobalAirportsLayer();
  }, [showGlobalAirports, mapReady, refreshGlobalAirportsLayer]);

  // Live OpenSky ADS-B Radar SVG Markers Layer (default OFF, zIndex 27, 30s throttled)
  const refreshAdsbRadarLayer = useCallback(
    async (force = false) => {
      const map = refs.mapRef.current;
      const maplibregl = refs.maplibreglRef.current;
      const container = refs.containerRef.current;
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

      if (
        controller.signal.aborted ||
        !showAdsbRadarRef.current ||
        refs.mapRef.current !== map
      ) {
        return;
      }

      removeMarkerList(adsbMarkersRef);
      const list = Array.isArray(res?.aircraft) ? res.aircraft : [];
      setAdsbVisibleCount(list.length);
      const activeLang = refs.langRef.current;

      list.forEach((ac) => {
        if (!isValidLatLng(ac.lat, ac.lng)) return;
        const spec = buildLiveAircraftPinSpec(ac);
        const el = createMarkerElement(spec.html, spec.iconSize[0], spec.iconSize[1], 27);
        const detailKey = `adsb_${ac.icao24}`;
        refs.detailRegistryRef.current.set(detailKey, { kind: 'radar_aircraft', aircraft: ac });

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
          if (refs.pickModeRef.current || refs.measureModeRef.current) return;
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
    [refs, openDetailPopup],
  );

  useEffect(() => {
    if (!mapReady) return;
    void refreshAdsbRadarLayer(false);
  }, [showAdsbRadar, isVisible, mapReady, refreshAdsbRadarLayer]);

  useEffect(() => {
    if (!mapReady || !adsbRefreshNonce || !showAdsbRadarRef.current) return;
    void refreshAdsbRadarLayer(true);
  }, [adsbRefreshNonce, mapReady, refreshAdsbRadarLayer]);

  const cleanupAviationLayers = useCallback(() => {
    adsbControllerRef.current?.abort();
    adsbControllerRef.current = null;
    removeMarkerList(airportMarkersRef);
    removeMarkerList(adsbMarkersRef);
  }, []);

  return {
    airportVisibleCount,
    adsbVisibleCount,
    flightArcsFcRef,
    refreshGlobalAirportsLayer,
    refreshAdsbRadarLayer,
    showGlobalAirportsRef,
    showAdsbRadarRef,
    cleanupAviationLayers,
  };
}
