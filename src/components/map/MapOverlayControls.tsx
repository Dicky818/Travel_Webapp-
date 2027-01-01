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
import { RAIL_CATEGORIES } from '../../data/japanRailData';
import { getDayColor } from '../../data/seedTrips';
import { getLastOverpassError, type OsmPoiCategory } from '../../services/osmPoiApi';
import type { LangCode, NationwideRailToggles, TripDay } from '../../types/travel';
import { t } from '../../utils/i18n';
import { BASEMAP_OPTIONS, type BasemapId } from '../../utils/mapStyleBuilder';
import { OSM_LAYER_GROUPS } from './mapConstants';
import { renderLayerSwatch } from './mapPopupBuilders';

export interface MapOverlayControlsProps {
  lang: LangCode;
  days: TripDay[];
  photoFootprintCount: number;
  replayWaypointCount: number;
  webglError: boolean;
  webglLost: boolean;
  onReloadWebgl: () => void;
  layersOpen: boolean;
  onToggleLayersOpen: () => void;
  onCloseLayers: () => void;
  isPartialDays: boolean;
  onFitBoundsScope: (onlyVisible: boolean) => void;
  onOpenRailTab?: () => void;
  replayActive: boolean;
  onToggleReplay?: (active: boolean) => void;
  globeMode: boolean;
  onToggleGlobeMode?: (on: boolean) => void;
  view3d: boolean;
  onToggle3d: () => void;
  onLocateMe: () => void;
  measureMode: boolean;
  onToggleMeasureMode: () => void;
  totalMeasureKm: number;
  onClearMeasure: () => void;
  basemap: BasemapId;
  onSelectBasemap: (id: BasemapId) => void;
  visibleDayIds: Record<string, boolean>;
  onToggleDayVisibility: (dayId: string) => void;
  onSetAllDaysVisibility: (on: boolean) => void;
  nationwideRailToggles: NationwideRailToggles;
  onToggleNationwideRailLayer?: (catId: string) => void;
  onSetAllNationwideRailLayers?: (on: boolean) => void;
  loadingNationwideRail: boolean;
  showGourmet: boolean;
  onToggleGourmet: (on: boolean) => void;
  showPhotos: boolean;
  onTogglePhotos: (on: boolean) => void;
  showGlobalAirports: boolean;
  onToggleGlobalAirports?: (on: boolean) => void;
  airportVisibleCount: number | null;
  showFlightArcs: boolean;
  onToggleFlightArcs?: (on: boolean) => void;
  showAdsbRadar: boolean;
  onToggleAdsbRadar?: (on: boolean) => void;
  adsbVisibleCount: number | null;
  showVisitedCountries: boolean;
  onToggleVisitedCountries?: (on: boolean) => void;
  visitedCountryCount: number;
  clusterPois: boolean;
  onToggleClusterPois: (on: boolean) => void;
  zoomWarning: boolean;
  onZoomForOsm: () => void;
  osmToggles: Record<OsmPoiCategory, boolean>;
  onSetOsmToggle: (cat: OsmPoiCategory, on: boolean) => void;
  osmLoadingMap: Record<OsmPoiCategory, boolean>;
  osmErrorMap: Record<OsmPoiCategory, boolean>;
  osmCountMap: Record<OsmPoiCategory, number | null>;
  onRetryOsmCategory: (cat: OsmPoiCategory) => void;
  isAnyOsmLoading: boolean;
  pickMode: boolean;
  onCancelPick?: () => void;
  geoMessage: string;
}

export default function MapOverlayControls({
  lang,
  days,
  photoFootprintCount,
  replayWaypointCount,
  webglError,
  webglLost,
  onReloadWebgl,
  layersOpen,
  onToggleLayersOpen,
  onCloseLayers,
  isPartialDays,
  onFitBoundsScope,
  onOpenRailTab,
  replayActive,
  onToggleReplay,
  globeMode,
  onToggleGlobeMode,
  view3d,
  onToggle3d,
  onLocateMe,
  measureMode,
  onToggleMeasureMode,
  totalMeasureKm,
  onClearMeasure,
  basemap,
  onSelectBasemap,
  visibleDayIds,
  onToggleDayVisibility,
  onSetAllDaysVisibility,
  nationwideRailToggles,
  onToggleNationwideRailLayer,
  onSetAllNationwideRailLayers,
  loadingNationwideRail,
  showGourmet,
  onToggleGourmet,
  showPhotos,
  onTogglePhotos,
  showGlobalAirports,
  onToggleGlobalAirports,
  airportVisibleCount,
  showFlightArcs,
  onToggleFlightArcs,
  showAdsbRadar,
  onToggleAdsbRadar,
  adsbVisibleCount,
  showVisitedCountries,
  onToggleVisitedCountries,
  visitedCountryCount,
  clusterPois,
  onToggleClusterPois,
  zoomWarning,
  onZoomForOsm,
  osmToggles,
  onSetOsmToggle,
  osmLoadingMap,
  osmErrorMap,
  osmCountMap,
  onRetryOsmCategory,
  isAnyOsmLoading,
  pickMode,
  onCancelPick,
  geoMessage,
}: MapOverlayControlsProps) {
  return (
    <>
      {webglError && (
        <div className="map-webgl-banner" id="map-webgl-error" role="alert">
          <strong>{t(lang, 'map.webglError')}</strong>
          <button type="button" className="btn btn-sm btn-primary" onClick={onReloadWebgl}>
            <RefreshCw size={13} />
            <span>{t(lang, 'map.webglReload')}</span>
          </button>
        </div>
      )}

      {!webglError && webglLost && (
        <div className="map-webgl-banner" id="map-webgl-lost-banner" role="alert">
          <strong>{t(lang, 'map.webglContextLost')}</strong>
          <button type="button" className="btn btn-sm btn-primary" onClick={onReloadWebgl}>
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
            onClick={onToggleLayersOpen}
          >
            <Layers size={14} />
            <span>{t(lang, 'map.layers')}</span>
          </button>

          {isPartialDays && (
            <button type="button" className="map-pill" onClick={() => onFitBoundsScope(true)}>
              <Crosshair size={13} />
              <span>{t(lang, 'map.fitDay')}</span>
            </button>
          )}

          <button type="button" className="map-pill" onClick={() => onFitBoundsScope(false)}>
            <Maximize2 size={13} />
            <span>{t(lang, 'map.fitAll')}</span>
          </button>
          {onOpenRailTab && (
            <button type="button" className="map-pill mobile-only" onClick={onOpenRailTab}>
              <TrainFront size={13} />
              <span>{t(lang, 'nav.rail')}</span>
            </button>
          )}
        </div>

        <div className="map-toolbar-group">
          {onToggleReplay && replayWaypointCount > 0 && (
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
            onClick={onToggle3d}
          >
            <Box size={13} />
            <span>{view3d ? t(lang, 'map.toggle2d') : t(lang, 'map.toggle3d')}</span>
          </button>

          <button type="button" className="map-pill" onClick={onLocateMe}>
            <Navigation size={13} />
            <span>{t(lang, 'map.locateMe')}</span>
          </button>

          <button
            type="button"
            className={`map-pill ${measureMode ? 'active' : ''}`}
            onClick={onToggleMeasureMode}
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
            <button
              type="button"
              className="btn btn-xs"
              onClick={onCloseLayers}
              aria-label={t(lang, 'common.close')}
            >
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
                onClick={() => onSelectBasemap(bm.id)}
              >
                {t(lang, bm.key)}
              </button>
            ))}
          </div>

          <div className="dropdown-divider" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ fontSize: 12 }}>{t(lang, 'map.dayLayersTitle')}</strong>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => onSetAllDaysVisibility(true)}
              >
                {t(lang, 'map.showAllDays')}
              </button>
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => onSetAllDaysVisibility(false)}
              >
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
                    background: checked ? 'var(--bg-subtle)' : 'transparent',
                    border: '1px solid var(--border-light)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDayVisibility(d.id)}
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
                  <span className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}>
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
                <span style={{ fontSize: 10, color: 'var(--accent-text)', fontWeight: 700 }}>…</span>
              )}
            </label>
          ))}

          <div className="dropdown-divider" />
          <strong style={{ fontSize: 12 }}>{t(lang, 'map.layers')}</strong>

          <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showGourmet}
              onChange={(e) => onToggleGourmet(e.target.checked)}
            />
            <span>{t(lang, 'map.overlayGourmet')}</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              id="photo-footprints-toggle"
              checked={showPhotos}
              onChange={(e) => onTogglePhotos(e.target.checked)}
            />
            <span style={{ flex: 1 }}>{t(lang, 'photos.mapLayerToggle')}</span>
            {photoFootprintCount > 0 && (
              <span className="tag num" style={{ fontSize: 10, padding: '0 6px' }}>
                {photoFootprintCount}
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
              {visitedCountryCount > 0 && (
                <span className="tag tag-green num" style={{ fontSize: 10, padding: '0 6px' }}>
                  {visitedCountryCount}
                </span>
              )}
            </label>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, cursor: 'pointer' }}>
            <input
              type="checkbox"
              id="osm-cluster-toggle"
              checked={clusterPois}
              onChange={(e) => onToggleClusterPois(e.target.checked)}
            />
            <span style={{ flex: 1 }}>{t(lang, 'map.clusterToggle')}</span>
            <span style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{t(lang, 'map.clusterHint')}</span>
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
                background: 'var(--warn-amber-bg)',
                border: '1px solid var(--warn-amber-border)',
                fontSize: 11,
                color: 'var(--warn-amber-text)',
              }}
            >
              <span style={{ lineHeight: 1.35 }}>{t(lang, 'map.zoomNotice')}</span>
              <button
                type="button"
                id="osm-zoom-in-btn"
                className="btn btn-xs btn-primary"
                style={{ flexShrink: 0 }}
                onClick={onZoomForOsm}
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
                  color: 'var(--text-muted)',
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
                    onChange={(e) => onSetOsmToggle(ov.id, e.target.checked)}
                  />
                  {renderLayerSwatch(ov)}
                  <span style={{ flex: 1 }}>{t(lang, ov.key)}</span>
                  {osmLoadingMap[ov.id] ? (
                    <span style={{ fontSize: 10, color: 'var(--accent-text)', fontWeight: 700 }}>…</span>
                  ) : osmErrorMap[ov.id] && osmToggles[ov.id] ? (
                    <button
                      type="button"
                      className="btn btn-xs btn-danger"
                      title={`${t(lang, 'map.osmError')} ${getLastOverpassError()}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRetryOsmCategory(ov.id);
                      }}
                    >
                      {t(lang, 'map.osmRetry')}
                    </button>
                  ) : osmToggles[ov.id] && osmCountMap[ov.id] !== null ? (
                    <span className="tag tag-green num" style={{ fontSize: 10, padding: '1px 6px' }}>
                      {osmCountMap[ov.id]}
                    </span>
                  ) : ov.extra ? (
                    <span className="num" style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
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
              onClick={() => onToggleDayVisibility(d.id)}
              title={`Toggle Day ${idx + 1} layer`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontWeight: 700,
                border: '1px solid',
                borderColor: on ? getDayColor(idx) : 'var(--border-med)',
                background: on ? 'var(--bg-surface)' : 'var(--bg-muted)',
                opacity: on ? 1 : 0.45,
                borderRadius: 999,
                padding: '2px 7px',
                fontSize: 10.5,
                cursor: 'pointer',
                color: 'var(--text-primary)',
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
          <button type="button" className="btn btn-xs" onClick={onClearMeasure}>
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
            <button type="button" className="btn btn-xs btn-primary" onClick={onZoomForOsm}>
              {t(lang, 'map.zoomInNow')}
            </button>
          )}
        </div>
      )}
    </>
  );
}
