import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Clock,
  Info,
  MapPin,
  Pencil,
  Plus,
  Route,
  Trash2,
  Upload,
} from 'lucide-react';
import { getDayColor } from '../data/seedTrips';
import FlightsHotelsCard from './FlightsHotelsCard';
import { formatMoney } from '../utils/currency';
import {
  TRANSIT_MODES,
  computeDayDistanceKm,
  estimateTransitMinutes,
  haversineKm,
} from '../utils/geo';
import { t } from '../utils/i18n';

export default function ItineraryPanel({
  lang,
  trip,
  activeDayIndex,
  onSelectDayIndex,
  selectedStopId,
  ratesFromHkd,
  onAddDay,
  onUpdateDayTitle,
  onRemoveEmptyDay,
  onOpenAddStop,
  onOpenEditStop,
  onMoveStop,
  onReorderStopByDrag,
  onCycleLegMode,
  onDeleteStop,
  onLocateStop,
  onOpenStopDetail,
  onSendToWishlist,
  onAssignWishlistToDay,
  onRemoveWishlist,
  onOpenGeoImport,
  onRemoveImportedTrack,
  onClearImportedTracks,
  onLocateTrack,
}) {
  const [subView, setSubView] = useState('timeline');
  const [dragInfo, setDragInfo] = useState(null);

  const days = trip?.days || [];
  const wishlist = trip?.wishlist || [];

  const visibleDays =
    activeDayIndex === -1
      ? days.map((d, idx) => ({ day: d, idx }))
      : days[activeDayIndex]
        ? [{ day: days[activeDayIndex], idx: activeDayIndex }]
        : [];

  return (
    <div className="pane-scroll">
      {/* Top Toolbar Card */}
      <div className="panel-card" style={{ padding: '10px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div className="pill-row">
            <button
              type="button"
              className={`pill-btn ${subView === 'timeline' ? 'active' : ''}`}
              onClick={() => setSubView('timeline')}
            >
              <Route size={13} />
              <span>{t(lang, 'itinerary.timeline')}</span>
            </button>
            <button
              type="button"
              className={`pill-btn ${subView === 'wishlist' ? 'active' : ''}`}
              onClick={() => setSubView('wishlist')}
            >
              <Bookmark size={13} />
              <span>{t(lang, 'itinerary.wishlist')}</span>
              <span className="tag num">{wishlist.length}</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              id="open-geo-import-itinerary-btn"
              className="btn btn-sm"
              onClick={() => onOpenGeoImport?.()}
              title={t(lang, 'geoImport.title')}
            >
              <Upload size={13} />
              <span>{t(lang, 'geoImport.shortBtn')}</span>
            </button>
            <button
              type="button"
              id="add-stop-btn"
              className="btn btn-sm btn-primary"
              onClick={() => onOpenAddStop(activeDayIndex === -1 ? 0 : activeDayIndex)}
            >
              <Plus size={13} />
              <span>{t(lang, 'itinerary.addStop')}</span>
            </button>
          </div>
        </div>

        {subView === 'timeline' && (
          <div className="pill-scroll">
            <button
              type="button"
              className={`pill-btn ${activeDayIndex === -1 ? 'active' : ''}`}
              onClick={() => onSelectDayIndex(-1)}
            >
              {t(lang, 'itinerary.allDays')}
            </button>
            {days.map((d, idx) => (
              <button
                key={d.id}
                type="button"
                className={`pill-btn ${activeDayIndex === idx ? 'active' : ''}`}
                onClick={() => onSelectDayIndex(idx)}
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
                <span>{t(lang, 'itinerary.dayLabel', { n: idx + 1 })}</span>
                <span className="num" style={{ opacity: 0.75 }}>
                  ({d.stops?.length || 0})
                </span>
              </button>
            ))}
            <button type="button" className="pill-btn" onClick={onAddDay}>
              {t(lang, 'itinerary.addDay')}
            </button>
          </div>
        )}
      </div>

      {subView === 'timeline' ? (
        <>
          <FlightsHotelsCard lang={lang} trip={trip} />

          <div style={{ fontSize: 11, color: '#64748b', padding: '0 2px' }}>
            {t(lang, 'itinerary.dragHint')}
          </div>

          {visibleDays.map(({ day, idx: dIdx }) => {
            const color = getDayColor(dIdx);
            const stops = day.stops || [];
            const dayKm = computeDayDistanceKm(stops);

            return (
              <section key={day.id} className="day-section">
                <div className="day-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                    <span className="day-badge" style={{ background: color }}>
                      D{dIdx + 1}
                    </span>
                    <input
                      className="input"
                      style={{ padding: '4px 8px', fontSize: 12.5, fontWeight: 700 }}
                      value={day.title || ''}
                      placeholder={t(lang, 'itinerary.dayTitlePlaceholder')}
                      onChange={(e) => onUpdateDayTitle(dIdx, e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span className="tag num">{dayKm} km</span>
                    {stops.length === 0 && days.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-xs btn-danger"
                        onClick={() => onRemoveEmptyDay(dIdx)}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() => onOpenAddStop(dIdx)}
                      title={t(lang, 'itinerary.addStop')}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>

                <div className="stop-list">
                  {stops.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#64748b', padding: '8px 4px' }}>
                      {t(lang, 'itinerary.noStops')}
                    </div>
                  ) : (
                    stops.map((stop, sIdx) => {
                      const prev = sIdx > 0 ? stops[sIdx - 1] : null;
                      const legKm =
                        prev && Number.isFinite(Number(prev.lat)) && Number.isFinite(Number(stop.lat))
                          ? haversineKm([Number(prev.lat), Number(prev.lng)], [Number(stop.lat), Number(stop.lng)])
                          : 0;
                      const mode = stop.modeFromPrev || 'rail';
                      const legMin = estimateTransitMinutes(legKm, mode);
                      const estHkd = (Number(stop.estJpy) || 0) / (ratesFromHkd?.JPY || 19.65);

                      return (
                        <div key={stop.id}>
                          {sIdx > 0 && (
                            <div className="leg-connector">
                              <button
                                type="button"
                                className="leg-chip num"
                                title={t(lang, 'itinerary.switchModeHint')}
                                onClick={() => {
                                  const nextIdx = (TRANSIT_MODES.indexOf(mode) + 1) % TRANSIT_MODES.length;
                                  onCycleLegMode(dIdx, stop.id, TRANSIT_MODES[nextIdx]);
                                }}
                              >
                                <Route size={11} />
                                <span>
                                  {t(lang, 'itinerary.legInfo', {
                                    km: legKm.toFixed(1),
                                    min: legMin,
                                    mode: t(lang, `itinerary.modes.${mode}`),
                                  })}
                                </span>
                              </button>
                            </div>
                          )}

                          <div
                            className={`stop-card ${selectedStopId === stop.id ? 'selected' : ''}`}
                            draggable
                            onDragStart={() => setDragInfo({ dayIndex: dIdx, stopIndex: sIdx })}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (dragInfo && dragInfo.dayIndex === dIdx && dragInfo.stopIndex !== sIdx) {
                                onReorderStopByDrag(dIdx, dragInfo.stopIndex, sIdx);
                              }
                              setDragInfo(null);
                            }}
                          >
                            <div className="stop-top">
                              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
                                <span className="stop-index" style={{ background: color }}>
                                  {sIdx + 1}
                                </span>
                                <div style={{ minWidth: 0 }}>
                                  <div className="stop-name">{stop.name}</div>
                                  <div className="stop-meta">
                                    <span className="num">
                                      <Clock size={11} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                                      {stop.time || '--:--'}
                                    </span>
                                    <span>·</span>
                                    <span>{t(lang, 'itinerary.stayMin', { min: stop.stayMin || 60 })}</span>
                                    <span className="tag tag-blue">
                                      {t(lang, `itinerary.cat.${stop.category || 'sight'}`)}
                                    </span>
                                    {stop.estJpy > 0 && (
                                      <span className="tag tag-amber num">
                                        ¥{Number(stop.estJpy).toLocaleString()} ({formatMoney(estHkd, 'HKD')})
                                      </span>
                                    )}
                                    {stop.bookingCode && (
                                      <span className="tag tag-green num">{stop.bookingCode}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {stop.notes && <div className="stop-notes">{stop.notes}</div>}

                            <div className="stop-actions">
                              <div className="pill-row">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  disabled={sIdx === 0}
                                  title={t(lang, 'itinerary.moveUp')}
                                  onClick={() => onMoveStop(dIdx, sIdx, -1)}
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  disabled={sIdx === stops.length - 1}
                                  title={t(lang, 'itinerary.moveDown')}
                                  onClick={() => onMoveStop(dIdx, sIdx, 1)}
                                >
                                  <ArrowDown size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  onClick={() => onLocateStop(dIdx, stop)}
                                >
                                  <MapPin size={11} />
                                  <span>{t(lang, 'itinerary.locateMap')}</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  onClick={() => onOpenStopDetail(dIdx, sIdx, stop)}
                                >
                                  <Info size={11} />
                                  <span>{t(lang, 'itinerary.details')}</span>
                                </button>
                              </div>

                              <div className="pill-row">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  title={t(lang, 'itinerary.sendToWishlist')}
                                  onClick={() => onSendToWishlist(dIdx, stop)}
                                >
                                  <Bookmark size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  title={t(lang, 'common.edit')}
                                  onClick={() => onOpenEditStop(dIdx, stop)}
                                >
                                  <Pencil size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-danger"
                                  title={t(lang, 'common.delete')}
                                  onClick={() => onDeleteStop(dIdx, stop.id)}
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </>
      ) : (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong style={{ fontSize: 13.5 }}>{t(lang, 'itinerary.wishlist')}</strong>
          {wishlist.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
              {t(lang, 'itinerary.noWishlist')}
            </p>
          ) : (
            wishlist.map((item) => (
              <div key={item.id} className="stop-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div className="stop-name">{item.name}</div>
                    {item.notes && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{item.notes}</div>}
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs btn-danger"
                    onClick={() => onRemoveWishlist(item.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                <div className="pill-row">
                  {days.map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      className="btn btn-xs btn-primary"
                      onClick={() => onAssignWishlistToDay(item.id, idx)}
                    >
                      {t(lang, 'itinerary.moveToDay', { n: idx + 1 })}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {(trip?.importedTracks || []).length > 0 && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Route size={13} />
              <span>{t(lang, 'geoImport.tracksListTitle')} ({trip.importedTracks.length})</span>
            </strong>
            <button
              type="button"
              className="btn btn-xs btn-danger"
              onClick={() => onClearImportedTracks?.()}
            >
              {t(lang, 'geoImport.clearTracks')}
            </button>
          </div>
          {trip.importedTracks.map((trk) => (
            <div
              key={trk.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: '6px 8px',
                borderRadius: 7,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                fontSize: 12,
              }}
            >
              <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: trk.color || '#0ea5e9',
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {trk.name}
                </span>
                <span className="tag tag-blue num">{trk.distanceKm} km</span>
              </div>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => onLocateTrack?.(trk)}
                  title={t(lang, 'itinerary.locateMap')}
                >
                  <MapPin size={11} />
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-danger"
                  onClick={() => onRemoveImportedTrack?.(trk.id)}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
