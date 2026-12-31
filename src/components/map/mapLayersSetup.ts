import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import type { MutableRefObject } from 'react';
import { EMPTY_FC } from '../../utils/mapStyleBuilder';
import { VECTOR_SOURCE_IDS } from './mapConstants';

export function ensureCustomSourcesAndLayers(map: MapLibreMap): void {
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

export function setGeoJsonSource(
  map: MapLibreMap | null,
  sourceId: string,
  data: GeoJSON.GeoJSON | null | undefined,
): void {
  if (!map) return;
  const src = map.getSource(sourceId) as GeoJSONSource | undefined;
  if (src && typeof src.setData === 'function') {
    src.setData(data || EMPTY_FC);
  }
}

export function createMarkerElement(
  html: string,
  width: number,
  height: number,
  zIndex: number,
): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'jp-ml-marker';
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.style.zIndex = String(zIndex);
  el.innerHTML = html;
  return el;
}

export function removeMarkerList(listRef: MutableRefObject<Marker[]>): void {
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
