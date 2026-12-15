import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  Maximize2,
  Navigation,
  Ruler,
  X,
} from 'lucide-react';
import { buildGourmetLinks } from '../data/gourmetData';
import { SHINKANSEN_CORRIDORS, matchCityCoords } from '../data/japanCities';
import { getDayColor } from '../data/seedTrips';
import { fetchOsmNearbyPois } from '../services/osmPoiApi';
import { formatMoney } from '../utils/currency';
import { escapeHtml, haversineKm } from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import { buildNumberedStopPinHtml, buildVectorPinHtml } from '../utils/mapPinIcons';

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

const OSM_STYLE = {
  konbini: { bg: '#0d9468', label: 'CVS' },
  drugstore: { bg: '#dc2626', label: 'Rx' },
  cafe: { bg: '#92400e', label: 'Cafe' },
  station: { bg: '#0b5cab', label: 'Sta' },
  toilet: { bg: '#475569', label: 'WC' },
};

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
  isVisible = true,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const shinkansenLayerRef = useRef(null);
  const gourmetLayerRef = useRef(null);
  const osmLayerRef = useRef(null);
  const measureLayerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const detailRegistryRef = useRef(new Map());
  const onOpenDetailRef = useRef(onOpenDetail);
  const onSelectStopRef = useRef(onSelectStop);
  const pickModeRef = useRef(pickMode);
  const onPickCoordsRef = useRef(onPickCoords);
  const measureModeRef = useRef(false);

  onOpenDetailRef.current = onOpenDetail;
  onSelectStopRef.current = onSelectStop;
  pickModeRef.current = pickMode;
  onPickCoordsRef.current = onPickCoords;

  const [basemap, setBasemap] = useState('osm');
  const [layersOpen, setLayersOpen] = useState(false);
  const [showGourmet, setShowGourmet] = useState(false);
  const [showShinkansen, setShowShinkansen] = useState(false);
  const [osmToggles, setOsmToggles] = useState({
    konbini: false,
    drugstore: false,
    cafe: false,
    station: false,
    toilet: false,
  });
  const [loadingOsm, setLoadingOsm] = useState(false);
  const [zoomWarning, setZoomWarning] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState([]);
  const [geoMessage, setGeoMessage] = useState('');

  measureModeRef.current = measureMode;

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const centerCity = matchCityCoords(trip?.region, trip?.days);
    const map = L.map(containerRef.current, {
      center: [centerCity.lat, centerCity.lng],
      zoom: 12,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    map.createPane('shinkansenPane').style.zIndex = '410';
    map.createPane('routePane').style.zIndex = '430';
    map.createPane('poiPane').style.zIndex = '450';
    map.createPane('gourmetPane').style.zIndex = '465';
    map.createPane('itineraryPane').style.zIndex = '480';
    map.createPane('measurePane').style.zIndex = '495';

    const cfg = BASEMAPS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    shinkansenLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    osmLayerRef.current = L.layerGroup().addTo(map);
    gourmetLayerRef.current = L.layerGroup().addTo(map);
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

    // 2-Stage Popup Detail Button Binding
    map.on('popupopen', (e) => {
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
    });

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Invalidate map size when switching layout or mobile tabs
  useEffect(() => {
    if (!isVisible || !mapRef.current) return;
    const id = setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
    }, 120);
    return () => clearTimeout(id);
  }, [isVisible]);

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

  // Render Itinerary Routes & Numbered SVG Markers (without selectedStopId so clicking opens popup immediately)
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();
    const days = trip?.days || [];
    const boundsPoints = [];

    days.forEach((day, dIdx) => {
      if (activeDayIndex !== -1 && activeDayIndex !== dIdx) return;
      const color = getDayColor(dIdx);
      const stops = (day.stops || []).filter(
        (s) => Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng)),
      );

      for (let i = 1; i < stops.length; i += 1) {
        const a = stops[i - 1];
        const b = stops[i];
        const mode = b.modeFromPrev || 'rail';
        const km = haversineKm([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]);
        const line = L.polyline(
          [
            [Number(a.lat), Number(a.lng)],
            [Number(b.lat), Number(b.lng)],
          ],
          {
            pane: 'routePane',
            color,
            weight: mode === 'walk' ? 3 : 4,
            opacity: 0.85,
            dashArray: mode === 'walk' ? '5, 6' : mode === 'shinkansen' ? '10, 4' : undefined,
          },
        );
        line.bindTooltip(`${km.toFixed(1)} km · ${t(lang, `itinerary.modes.${mode}`)}`, {
          sticky: true,
        });
        line.addTo(layer);
      }

      stops.forEach((stop, sIdx) => {
        const lat = Number(stop.lat);
        const lng = Number(stop.lng);
        boundsPoints.push([lat, lng]);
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
        marker.addTo(layer);
        markersByIdRef.current.set(stop.id, {
          marker,
          dayNumber: dIdx + 1,
          order: sIdx + 1,
          category: stop.category || 'sight',
          bg: color,
        });
      });
    });

    if (boundsPoints.length && !focusTarget) {
      map.fitBounds(boundsPoints, { padding: [46, 46], maxZoom: 14, animate: true });
    }
  }, [trip, activeDayIndex, lang, ratesFromHkd]);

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
    const map = mapRef.current;
    if (!map || !focusTarget || !Number.isFinite(focusTarget.lat) || !Number.isFinite(focusTarget.lng)) {
      return;
    }
    map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom || 15, { duration: 0.6 });
  }, [focusTarget]);

  // Render Shinkansen Corridors
  useEffect(() => {
    const layer = shinkansenLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showShinkansen) return;

    SHINKANSEN_CORRIDORS.forEach((line) => {
      L.polyline(line.coords, {
        pane: 'shinkansenPane',
        color: line.color,
        weight: 3.5,
        opacity: 0.72,
        dashArray: '8, 5',
      })
        .bindTooltip(line.name, { sticky: true })
        .addTo(layer);
    });
  }, [showShinkansen]);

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

  // On-Demand OSM Nearby Amenities
  const refreshOsmLayers = async () => {
    const map = mapRef.current;
    const layer = osmLayerRef.current;
    if (!map || !layer) return;
    const activeCats = Object.entries(osmToggles)
      .filter(([, on]) => on)
      .map(([cat]) => cat);

    layer.clearLayers();
    if (activeCats.length === 0) {
      setZoomWarning(false);
      return;
    }

    if (map.getZoom() < 13) {
      setZoomWarning(true);
      return;
    }
    setZoomWarning(false);
    setLoadingOsm(true);

    try {
      const bounds = map.getBounds();
      const results = await Promise.all(activeCats.map((cat) => fetchOsmNearbyPois(cat, bounds)));
      layer.clearLayers();
      results.flat().forEach((poi) => {
        const st = OSM_STYLE[poi.category] || { bg: '#334155' };
        const icon = L.divIcon({
          className: 'jp-pin-hit',
          html: buildVectorPinHtml({
            type: poi.category,
            bg: st.bg,
            size: 22,
          }),
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });

        const detailKey = `osm_${poi.id}`;
        detailRegistryRef.current.set(detailKey, { kind: 'osm', poi });
        const popupHtml = `
          <div>
            <div class="jp-popup-title">${escapeHtml(poi.name)}</div>
            <div class="jp-popup-sub">${escapeHtml(poi.brand || poi.category.toUpperCase())}${poi.hours ? ` · ${escapeHtml(poi.hours)}` : ''}</div>
            <div class="jp-popup-detail-footer">
              <a href="https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}" target="_blank" rel="noopener" style="font-size:11px;color:#0b5cab;font-weight:700;text-decoration:none;">Google Maps ↗</a>
              <button type="button" class="jp-popup-detail-btn" data-detail-id="${escapeHtml(detailKey)}">${escapeHtml(t(lang, 'map.detailsBtn'))}</button>
            </div>
          </div>
        `;
        L.marker([poi.lat, poi.lng], { icon, pane: 'poiPane' })
          .bindPopup(popupHtml)
          .addTo(layer);
      });
    } finally {
      setLoadingOsm(false);
    }
  };

  useEffect(() => {
    refreshOsmLayers();
  }, [osmToggles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onMoveEnd = () => {
      if (Object.values(osmToggles).some(Boolean)) {
        refreshOsmLayers();
      }
    };
    map.on('moveend', onMoveEnd);
    return () => map.off('moveend', onMoveEnd);
  }, [osmToggles]);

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

  const totalMeasureKm = measurePoints.reduce((acc, pt, idx) => {
    if (idx === 0) return 0;
    return acc + haversineKm(measurePoints[idx - 1], pt);
  }, 0);

  const fitBoundsScope = (onlyActive) => {
    const map = mapRef.current;
    if (!map) return;
    const pts = [];
    (trip?.days || []).forEach((d, idx) => {
      if (onlyActive && activeDayIndex !== -1 && activeDayIndex !== idx) return;
      (d.stops || []).forEach((s) => {
        if (Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng))) {
          pts.push([Number(s.lat), Number(s.lng)]);
        }
      });
    });
    if (pts.length) {
      map.fitBounds(pts, { padding: [46, 46], maxZoom: 15, animate: true });
    } else {
      const c = matchCityCoords(trip?.region);
      map.flyTo([c.lat, c.lng], 12);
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
        map.flyTo([latitude, longitude], 15);
      },
      () => {
        setGeoMessage(t(lang, 'map.geoDenied'));
        setTimeout(() => setGeoMessage(''), 3000);
      },
      { timeout: 6000 },
    );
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

          {activeDayIndex !== -1 && (
            <button type="button" className="map-pill" onClick={() => fitBoundsScope(true)}>
              <Crosshair size={13} />
              <span>{t(lang, 'map.fitDay')}</span>
            </button>
          )}

          <button type="button" className="map-pill" onClick={() => fitBoundsScope(false)}>
            <Maximize2 size={13} />
            <span>{t(lang, 'map.fitAll')}</span>
          </button>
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

      {/* Layers Popover */}
      {layersOpen && (
        <div className="map-layers-popover">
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
              checked={showShinkansen}
              onChange={(e) => setShowShinkansen(e.target.checked)}
            />
            <span>{t(lang, 'map.overlayShinkansen')}</span>
          </label>

          <div className="dropdown-divider" />
          {[
            { id: 'konbini', key: 'map.overlayKonbini' },
            { id: 'drugstore', key: 'map.overlayDrugstore' },
            { id: 'cafe', key: 'map.overlayCafe' },
            { id: 'station', key: 'map.overlayStation' },
            { id: 'toilet', key: 'map.overlayToilet' },
          ].map((ov) => (
            <label
              key={ov.id}
              style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}
            >
              <input
                type="checkbox"
                checked={osmToggles[ov.id]}
                onChange={(e) =>
                  setOsmToggles((prev) => ({ ...prev, [ov.id]: e.target.checked }))
                }
              />
              <span>{t(lang, ov.key)}</span>
            </label>
          ))}
        </div>
      )}

      {/* Day Color Legend */}
      <div className="map-legend">
        {(trip?.days || []).map((d, idx) => (
          <span
            key={d.id}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: getDayColor(idx),
                display: 'inline-block',
              }}
            />
            <span>D{idx + 1}</span>
          </span>
        ))}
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

      {!pickMode && !measureMode && (zoomWarning || loadingOsm || geoMessage) && (
        <div className="map-banner">
          <span>
            {loadingOsm
              ? t(lang, 'map.loadingOsm')
              : zoomWarning
                ? t(lang, 'map.zoomNotice')
                : geoMessage}
          </span>
        </div>
      )}
    </div>
  );
}
