import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { Marker } from 'maplibre-gl';
import { RAIL_CATEGORIES } from '../../data/japanRailData';
import {
  loadNationwideRailways,
  loadNationwideStations,
  type NationwideRailwaysDataset,
  type NationwideStationsDataset,
} from '../../services/japanRailService';
import type { NationwideRailToggles } from '../../types/travel';
import { escapeHtml } from '../../utils/geo';
import { isValidLatLng } from '../../utils/mapStyleBuilder';
import { createMarkerElement, removeMarkerList } from './mapLayersSetup';
import type { FitBoundsOptions, MapSharedRefs, RailHighlightPayload, RailHighlightStop } from './mapTypes';

interface UseRailStationLabelsParams {
  refs: MapSharedRefs;
  mapReady: boolean;
  isVisible: boolean;
  nationwideRailToggles: NationwideRailToggles;
  selectedRailHighlight: RailHighlightPayload | null;
  safeFitBounds: (rawPoints: Array<[number, number]>, options?: FitBoundsOptions) => void;
}

export interface UseRailStationLabelsReturn {
  railDataset: NationwideRailwaysDataset | null;
  loadingNationwideRail: boolean;
  renderRailStationLabelsRef: MutableRefObject<() => void>;
  cleanupRailMarkers: () => void;
}

export function useRailStationLabels({
  refs,
  mapReady,
  isVisible,
  nationwideRailToggles,
  selectedRailHighlight,
  safeFitBounds,
}: UseRailStationLabelsParams): UseRailStationLabelsReturn {
  const [railDataset, setRailDataset] = useState<NationwideRailwaysDataset | null>(null);
  const [railStationsDataset, setRailStationsDataset] = useState<NationwideStationsDataset | null>(
    null,
  );
  const [loadingNationwideRail, setLoadingNationwideRail] = useState(false);

  const railDotMarkersRef = useRef<Marker[]>([]);
  const railLabelMarkersRef = useRef<Marker[]>([]);
  const renderRailStationLabelsRef = useRef<() => void>(() => {});

  const anyNationwideRailOn = Object.values(nationwideRailToggles || {}).some(Boolean);

  // Lazy-load nationwide Japan railway geometries & stations on first enable
  useEffect(() => {
    if (!anyNationwideRailOn || (railDataset && railStationsDataset) || loadingNationwideRail) {
      return;
    }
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
    const boundsPts: Array<[number, number]> = [];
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
    const map = refs.mapRef.current;
    const maplibregl = refs.maplibreglRef.current;
    const container = refs.containerRef.current;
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
    const inPaddedView = (lat: number, lng: number): boolean =>
      lat >= b.getSouth() - latPad &&
      lat <= b.getNorth() + latPad &&
      lng >= b.getWest() - lngPad &&
      lng <= b.getEast() + lngPad;

    const placedBoxes: Array<{ x1: number; x2: number; y1: number; y2: number }> = [];
    const seenStationKeys = new Set<string>();

    const openStationDetail = (
      st: RailHighlightStop & { catGroup?: string },
      fallbackOp = '',
      fallbackNet = '',
    ): void => {
      refs.onOpenDetailRef.current?.({
        kind: 'osm',
        poi: {
          id: st.id || `rail_st_${st.name}_${st.lat}`,
          category: 'station',
          name: st.name,
          jpName: st.jpName || st.name,
          enName: st.enName || '',
          operator: st.operator || fallbackOp,
          network:
            st.network ||
            (Array.isArray(st.lines) ? st.lines.slice(0, 3).join(' · ') : fallbackNet),
          lat: Number(st.lat),
          lng: Number(st.lng),
          stationRef: '',
          brand: '',
          hours: '',
          osmId: '',
          stationType: 'station',
          wheelchair: '',
        },
      });
    };

    const tryReserveBox = (px: number, py: number, text: string, isHighlighted: boolean): boolean => {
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

    const addStationDot = (
      lat: number,
      lng: number,
      color: string,
      radius: number,
      onClickFn: () => void,
    ): void => {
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

    const addStationLabel = (
      lat: number,
      lng: number,
      name: string,
      color: string,
      isHighlighted: boolean,
      onClickFn: () => void,
    ): void => {
      const cls = isHighlighted
        ? 'jp-rail-st-label jp-rail-st-label--hl'
        : 'jp-rail-st-label jp-rail-st-label--net';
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
          addStationLabel(lat, lng, st.name, hlColor, true, () =>
            openStationDetail(st, hlOp, hlName),
          );
        }
      });
    }

    // Priority 2: Enabled nationwide rail stations (zoom-gated + viewport-culled)
    if (hasNetLayers && railStationsDataset) {
      const catColorMap: Record<string, string> = Object.fromEntries(
        RAIL_CATEGORIES.map((c) => [c.id, c.color]),
      );
      const candidates: Array<{
        st: NationwideStationsDataset['stations'][number];
        isShinkansenSt: boolean;
        score: number;
      }> = [];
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
          addStationDot(st.lat, st.lng, stColor, isShinkansenSt ? 4 : 3, () =>
            openStationDetail(st),
          );
          addStationLabel(st.lat, st.lng, st.name, stColor, false, () => openStationDetail(st));
        }
      }
    }
  }, [refs, selectedRailHighlight, anyNationwideRailOn, nationwideRailToggles, railStationsDataset]);

  renderRailStationLabelsRef.current = renderRailStationLabels;

  useEffect(() => {
    if (!mapReady) return undefined;
    renderRailStationLabels();
    const map = refs.mapRef.current;
    if (!map) return undefined;
    const onViewportChange = (): void => renderRailStationLabels();
    map.on('moveend', onViewportChange);
    map.on('zoomend', onViewportChange);
    return () => {
      map.off('moveend', onViewportChange);
      map.off('zoomend', onViewportChange);
    };
  }, [refs, renderRailStationLabels, isVisible, mapReady]);

  const cleanupRailMarkers = useCallback(() => {
    removeMarkerList(railDotMarkersRef);
    removeMarkerList(railLabelMarkersRef);
  }, []);

  return {
    railDataset,
    loadingNationwideRail,
    renderRailStationLabelsRef,
    cleanupRailMarkers,
  };
}
