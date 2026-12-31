import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { Marker } from 'maplibre-gl';
import {
  fetchOsmNearbyPoisWithStatus,
  type OsmPoi,
  type OsmPoiCategory,
} from '../../services/osmPoiApi';
import { escapeHtml } from '../../utils/geo';
import { t } from '../../utils/i18n';
import { buildOsmPoiPinSpec, getKonbiniBrandTheme } from '../../utils/mapPinIcons';
import { isValidLatLng } from '../../utils/mapStyleBuilder';
import {
  OSM_CATEGORIES,
  OSM_CLUSTER_COLORS,
  OSM_Z_INDEX,
  createOsmCategoryMap,
  loadSupercluster,
} from './mapConstants';
import { createMarkerElement, removeMarkerList } from './mapLayersSetup';
import { buildStationPopupHtml } from './mapPopupBuilders';
import type { FlyToOptions, MapSharedRefs, OpenDetailPopupFn } from './mapTypes';

interface UseOsmFacilityLayersParams {
  refs: MapSharedRefs;
  mapReady: boolean;
  safeFlyTo: (lat: number, lng: number, zoom?: number, options?: FlyToOptions) => void;
  openDetailPopup: OpenDetailPopupFn;
}

export interface UseOsmFacilityLayersReturn {
  osmToggles: Record<OsmPoiCategory, boolean>;
  setOsmToggle: (category: OsmPoiCategory, enabled: boolean) => void;
  osmLoadingMap: Record<OsmPoiCategory, boolean>;
  osmCountMap: Record<OsmPoiCategory, number | null>;
  osmErrorMap: Record<OsmPoiCategory, boolean>;
  isAnyOsmLoading: boolean;
  zoomWarning: boolean;
  clusterPois: boolean;
  setClusterPoisAndRefresh: (next: boolean) => void;
  refreshSingleOsmCategory: (category: OsmPoiCategory, enabled: boolean) => Promise<void>;
  refreshActiveOsmCategories: () => void;
  refreshSingleOsmCategoryRef: MutableRefObject<
    (category: OsmPoiCategory, enabled: boolean) => Promise<void>
  >;
  osmTogglesRef: MutableRefObject<Record<OsmPoiCategory, boolean>>;
  cleanupOsmLayers: () => void;
}

export function useOsmFacilityLayers({
  refs,
  mapReady,
  safeFlyTo,
  openDetailPopup,
}: UseOsmFacilityLayersParams): UseOsmFacilityLayersReturn {
  const [clusterPois, setClusterPois] = useState(true);
  const clusterPoisRef = useRef(true);
  clusterPoisRef.current = clusterPois;

  const [osmToggles, setOsmToggles] = useState<Record<OsmPoiCategory, boolean>>(() =>
    createOsmCategoryMap(false),
  );
  const [osmLoadingMap, setOsmLoadingMap] = useState<Record<OsmPoiCategory, boolean>>(() =>
    createOsmCategoryMap(false),
  );
  const [osmCountMap, setOsmCountMap] = useState<Record<OsmPoiCategory, number | null>>(() =>
    createOsmCategoryMap<number | null>(null),
  );
  const [osmErrorMap, setOsmErrorMap] = useState<Record<OsmPoiCategory, boolean>>(() =>
    createOsmCategoryMap(false),
  );
  const [zoomWarning, setZoomWarning] = useState(false);

  const osmMarkersRef = useRef<Record<OsmPoiCategory, Marker[]>>(
    createOsmCategoryMap<Marker[]>(() => []),
  );
  const osmControllersRef = useRef<Partial<Record<OsmPoiCategory, AbortController | null>>>({});
  const osmTogglesRef = useRef(osmToggles);
  osmTogglesRef.current = osmToggles;
  const prevOsmTogglesRef = useRef<Record<OsmPoiCategory, boolean>>(createOsmCategoryMap(false));

  const isAnyOsmLoading = Object.values(osmLoadingMap).some(Boolean);

  // Independent per-category OSM POI fetcher & renderer (lazy supercluster below Z15)
  const refreshSingleOsmCategory = useCallback(
    async (category: OsmPoiCategory, enabled: boolean) => {
      const map = refs.mapRef.current;
      const maplibregl = refs.maplibreglRef.current;
      const container = refs.containerRef.current;
      if (!map || !maplibregl || !container) return;

      osmControllersRef.current[category]?.abort();
      osmControllersRef.current[category] = null;

      const clearCategory = (): void => {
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
        const { pois, failed } = await fetchOsmNearbyPoisWithStatus(
          category,
          bounds,
          controller.signal,
        );
        if (controller.signal.aborted) return;

        if (failed) {
          setOsmErrorMap((prev) => ({ ...prev, [category]: true }));
          setOsmCountMap((prev) => ({ ...prev, [category]: null }));
          return;
        }

        clearCategory();
        const validPois = (pois || []).filter((poi) => isValidLatLng(poi?.lat, poi?.lng));
        const zIndex = OSM_Z_INDEX[category] || 14;
        const nextMarkers: Marker[] = [];

        const addSinglePoi = (poi: OsmPoi): void => {
          const spec = buildOsmPoiPinSpec(poi);
          const el = createMarkerElement(spec.html, spec.iconSize[0], spec.iconSize[1], zIndex);
          const detailKey = `osm_${poi.id}`;
          refs.detailRegistryRef.current.set(detailKey, { kind: 'osm', poi });

          let popupHtml = '';
          if (category === 'station') {
            popupHtml = buildStationPopupHtml(poi, detailKey, refs.langRef.current, null, true);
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
                  <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(refs.langRef.current, 'map.detailsBtn'))}</button>
                </div>
              </div>
            `;
          }

          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (refs.pickModeRef.current || refs.measureModeRef.current) return;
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
            const index = new SuperclusterCtor<{ idx: number }>({ radius: 44, maxZoom: 14 });
            const features: Array<GeoJSON.Feature<GeoJSON.Point, { idx: number }>> = validPois.map(
              (poi, idx) => ({
                type: 'Feature',
                properties: { idx },
                geometry: { type: 'Point', coordinates: [Number(poi.lng), Number(poi.lat)] },
              }),
            );
            index.load(features);
            const clusters = index.getClusters(
              [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
              Math.floor(currZoom),
            );
            const color = OSM_CLUSTER_COLORS[category] || '#0b5cab';

            clusters.forEach((feat) => {
              const [cLng, cLat] = feat.geometry.coordinates;
              const props = feat.properties as {
                cluster?: boolean;
                point_count?: number;
                point_count_abbreviated?: string | number;
                cluster_id?: number;
                idx?: number;
              };
              if (props?.cluster && typeof props.cluster_id === 'number') {
                const count = props.point_count || 0;
                const label = escapeHtml(String(props.point_count_abbreviated || count));
                const size = count >= 30 ? 36 : count >= 10 ? 32 : 28;
                const html = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="${color}" fill-opacity="0.92" stroke="#ffffff" stroke-width="2.2"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="11" font-weight="800" font-family="system-ui,sans-serif">${label}</text></svg>`;
                const el = createMarkerElement(html, size, size, zIndex + 1);
                const clusterId = props.cluster_id;
                el.addEventListener('click', (ev) => {
                  ev.stopPropagation();
                  const expZoom = Math.min(16, index.getClusterExpansionZoom(clusterId));
                  safeFlyTo(cLat, cLng, expZoom, { duration: 0.4 });
                });
                nextMarkers.push(
                  new maplibregl.Marker({ element: el, anchor: 'center' })
                    .setLngLat([cLng, cLat])
                    .addTo(map),
                );
              } else if (typeof props?.idx === 'number') {
                const poi = validPois[props.idx];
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
    [refs, safeFlyTo, openDetailPopup],
  );

  const refreshSingleOsmCategoryRef = useRef(refreshSingleOsmCategory);
  refreshSingleOsmCategoryRef.current = refreshSingleOsmCategory;

  useEffect(() => {
    if (!mapReady) return;
    const prev = prevOsmTogglesRef.current;
    OSM_CATEGORIES.forEach((cat) => {
      if (prev[cat] !== osmToggles[cat]) {
        void refreshSingleOsmCategory(cat, osmToggles[cat]);
        prev[cat] = osmToggles[cat];
      }
    });
  }, [osmToggles, mapReady, refreshSingleOsmCategory]);

  const setOsmToggle = useCallback((category: OsmPoiCategory, enabled: boolean) => {
    setOsmToggles((prev) => ({ ...prev, [category]: enabled }));
  }, []);

  const refreshActiveOsmCategories = useCallback(() => {
    const current = osmTogglesRef.current;
    OSM_CATEGORIES.forEach((cat) => {
      if (current[cat]) {
        void refreshSingleOsmCategory(cat, true);
      }
    });
  }, [refreshSingleOsmCategory]);

  const setClusterPoisAndRefresh = useCallback(
    (next: boolean) => {
      clusterPoisRef.current = next;
      setClusterPois(next);
      refreshActiveOsmCategories();
    },
    [refreshActiveOsmCategories],
  );

  const cleanupOsmLayers = useCallback(() => {
    OSM_CATEGORIES.forEach((cat) => {
      osmControllersRef.current[cat]?.abort();
      osmControllersRef.current[cat] = null;
      const listRef = { current: osmMarkersRef.current[cat] };
      removeMarkerList(listRef);
      osmMarkersRef.current[cat] = [];
    });
  }, []);

  return {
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
    refreshActiveOsmCategories,
    refreshSingleOsmCategoryRef,
    osmTogglesRef,
    cleanupOsmLayers,
  };
}
