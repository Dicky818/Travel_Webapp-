import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Clock,
  GripVertical,
  Info,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Route,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { getDayColor } from '../data/seedTrips';
import { buildLegCacheKey } from '../services/routingApi';
import type {
  CachedRouteEntry,
  FlightRecord,
  ImportedTrack,
  LangCode,
  Stop,
  Trip,
} from '../types/travel';
import FlightsHotelsCard from './FlightsHotelsCard';
import { formatMoney, type FxRatesMap } from '../utils/currency';
import {
  TRANSIT_MODES,
  computeDayDistanceKm,
  estimateTransitMinutes,
  haversineKm,
  type TransitMode,
} from '../utils/geo';
import { pickLocalized, t } from '../utils/i18n';
import { parseFormattedNoteLines } from '../utils/noteFormatter';

type ItinerarySubView = 'timeline' | 'wishlist';

interface DragStopData {
  type: 'stop';
  dayIndex: number;
  stopIndex: number;
}

interface DragDayData {
  type: 'day';
  dayIndex: number;
}

type DragItemData = DragStopData | DragDayData;

export interface ItineraryPanelProps {
  lang: LangCode;
  trip: Trip | null | undefined;
  activeDayIndex: number;
  onSelectDayIndex: (dayIndex: number) => void;
  selectedStopId: string | null;
  ratesFromHkd?: FxRatesMap;
  realRoutesByLegKey?: Record<string, CachedRouteEntry>;
  routingDayIdx?: number | null;
  onFetchDayRealRoutes?: (dayIdx: number) => void;
  onAddDay: () => void;
  onUpdateDayTitle: (dayIdx: number, title: string) => void;
  onRemoveEmptyDay: (dayIdx: number) => void;
  onOpenAddStop: (dayIdx: number) => void;
  onOpenEditStop: (dayIdx: number, stop: Stop) => void;
  onMoveStop: (dayIdx: number, stopIdx: number, delta: number) => void;
  onMoveStopByDrag?: (
    fromDayIdx: number,
    fromStopIdx: number,
    toDayIdx: number,
    toStopIdx: number,
  ) => void;
  onCycleLegMode: (dayIdx: number, stopId: string, nextMode: TransitMode) => void;
  onDeleteStop: (dayIdx: number, stopId: string) => void;
  onLocateStop: (dayIdx: number, stop: Stop) => void;
  onOpenStopDetail: (dayIdx: number, stopIdx: number, stop: Stop) => void;
  onSendToWishlist: (dayIdx: number, stop: Stop) => void;
  onAssignWishlistToDay: (wishlistId: string, targetDayIdx: number) => void;
  onRemoveWishlist: (wishlistId: string) => void;
  onOpenGeoImport?: () => void;
  onRemoveImportedTrack?: (trackId: string) => void;
  onClearImportedTracks?: () => void;
  onLocateTrack?: (track: ImportedTrack) => void;
  onOpenAviation?: () => void;
  onUpdateTripFlights?: (nextFlights: FlightRecord[]) => void;
  onStampStop?: (dayIdx: number, stop: Stop) => void;
  onNotify?: (message: string) => void;
}

interface FormattedNoteLinesProps {
  text?: string | null;
  className?: string;
}

function FormattedNoteLines({ text, className = 'stop-notes' }: FormattedNoteLinesProps) {
  const lines = parseFormattedNoteLines(text);
  if (!lines.length) return null;
  return (
    <div className={className}>
      {lines.map((ln, idx) => (
        <div key={idx} className="stop-note-line">
          {ln.emoji ? <span className="stop-note-emoji">{ln.emoji}</span> : null}
          <span>
            {ln.parts.map((part, pIdx) =>
              part.type === 'url' ? (
                <a
                  key={pIdx}
                  href={part.value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stop-note-link"
                  onClick={(e) => e.stopPropagation()}
                >
                  {part.value}
                </a>
              ) : (
                <span key={pIdx}>{part.value}</span>
              ),
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

interface DroppableDaySectionProps {
  dIdx: number;
  children: ReactNode;
}

function DroppableDaySection({ dIdx, children }: DroppableDaySectionProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day-drop-${dIdx}`,
    data: { type: 'day', dayIndex: dIdx } satisfies DragDayData,
  });
  return (
    <section ref={setNodeRef} className={`day-section ${isOver ? 'drop-over' : ''}`}>
      {children}
    </section>
  );
}

interface SortableStopCardProps {
  lang: LangCode;
  dIdx: number;
  sIdx: number;
  stop: Stop;
  stopsCount: number;
  color: string;
  selectedStopId: string | null;
  ratesFromHkd?: FxRatesMap;
  isStamped: boolean;
  onMoveStop: (dayIdx: number, stopIdx: number, delta: number) => void;
  onLocateStop: (dayIdx: number, stop: Stop) => void;
  onOpenStopDetail: (dayIdx: number, stopIdx: number, stop: Stop) => void;
  onSendToWishlist: (dayIdx: number, stop: Stop) => void;
  onOpenEditStop: (dayIdx: number, stop: Stop) => void;
  onDeleteStop: (dayIdx: number, stopId: string) => void;
  onStampStop?: (dayIdx: number, stop: Stop) => void;
}

function SortableStopCard({
  lang,
  dIdx,
  sIdx,
  stop,
  stopsCount,
  color,
  selectedStopId,
  ratesFromHkd,
  isStamped,
  onMoveStop,
  onLocateStop,
  onOpenStopDetail,
  onSendToWishlist,
  onOpenEditStop,
  onDeleteStop,
  onStampStop,
}: SortableStopCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: stop.id,
    data: { type: 'stop', dayIndex: dIdx, stopIndex: sIdx } satisfies DragStopData,
  });

  const estJpy = Number(stop.estJpy) || 0;
  const estHkd = estJpy / (ratesFromHkd?.JPY || 19.65);
  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`stop-card ${selectedStopId === stop.id ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
    >
      <div className="stop-top">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, minWidth: 0, flex: 1 }}>
          <button
            type="button"
            className="btn btn-xs drag-handle"
            aria-label={t(lang, 'itinerary.dragHandleLabel')}
            title={t(lang, 'itinerary.dragHandleLabel')}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={12} />
          </button>
          <span className="stop-index" style={{ background: color, flexShrink: 0 }}>
            {sIdx + 1}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="stop-name">{pickLocalized(stop.name, lang)}</div>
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
              {estJpy > 0 && (
                <span className="tag tag-amber num">
                  ¥{estJpy.toLocaleString()} ({formatMoney(estHkd, 'HKD')})
                </span>
              )}
              {stop.bookingCode && (
                <span className="tag tag-green num">{stop.bookingCode}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {stop.notes && <FormattedNoteLines text={stop.notes} className="stop-notes" />}
      {stop.highlights && (
        <div className="stop-highlights">
          <div className="stop-highlights-title">📸 {t(lang, 'itinerary.highlightsTitle')}</div>
          <FormattedNoteLines text={stop.highlights} className="" />
        </div>
      )}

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
            disabled={sIdx === stopsCount - 1}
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
          {onStampStop && (
            <button
              type="button"
              className="btn btn-xs"
              style={
                isStamped
                  ? {
                      borderColor: 'var(--live-green-border)',
                      color: 'var(--live-green-text)',
                      background: 'var(--live-green-bg)',
                      fontWeight: 700,
                    }
                  : undefined
              }
              title={isStamped ? t(lang, 'passport.stampedBadge') : t(lang, 'passport.stampStopBtn')}
              onClick={() => onStampStop(dIdx, stop)}
            >
              <Stamp size={11} />
              {isStamped && <span>{t(lang, 'passport.stampedShort')}</span>}
            </button>
          )}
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
  );
}

export default function ItineraryPanel({
  lang,
  trip,
  activeDayIndex,
  onSelectDayIndex,
  selectedStopId,
  ratesFromHkd,
  realRoutesByLegKey = {},
  routingDayIdx = null,
  onFetchDayRealRoutes,
  onAddDay,
  onUpdateDayTitle,
  onRemoveEmptyDay,
  onOpenAddStop,
  onOpenEditStop,
  onMoveStop,
  onMoveStopByDrag,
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
  onOpenAviation,
  onUpdateTripFlights,
  onStampStop,
  onNotify,
}: ItineraryPanelProps) {
  const [subView, setSubView] = useState<ItinerarySubView>('timeline');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const days = trip?.days || [];
  const wishlist = trip?.wishlist || [];
  const importedTracks = trip?.importedTracks || [];
  const stampedStopIdSet = new Set<string>(
    (trip?.stamps || [])
      .map((st) => (typeof st.sourceStopId === 'string' ? st.sourceStopId : ''))
      .filter((id): id is string => Boolean(id)),
  );

  const visibleDays =
    activeDayIndex === -1
      ? days.map((d, idx) => ({ day: d, idx }))
      : days[activeDayIndex]
        ? [{ day: days[activeDayIndex], idx: activeDayIndex }]
        : [];

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!active || !over || active.id === over.id) return;
    const fromData = active.data?.current as DragItemData | undefined;
    const overData = over.data?.current as DragItemData | undefined;
    if (!fromData || fromData.type !== 'stop' || !overData) return;

    const fromDayIdx = fromData.dayIndex;
    const fromStopIdx = fromData.stopIndex;

    if (overData.type === 'stop') {
      const toDayIdx = overData.dayIndex;
      const toStopIdx = overData.stopIndex;
      if (fromDayIdx === toDayIdx && fromStopIdx === toStopIdx) return;
      onMoveStopByDrag?.(fromDayIdx, fromStopIdx, toDayIdx, toStopIdx);
    } else if (overData.type === 'day') {
      const toDayIdx = overData.dayIndex;
      const targetLen = days[toDayIdx]?.stops?.length || 0;
      onMoveStopByDrag?.(fromDayIdx, fromStopIdx, toDayIdx, targetLen);
    }
  };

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
          <FlightsHotelsCard
            lang={lang}
            trip={trip}
            onOpenAviation={onOpenAviation}
            onUpdateTripFlights={onUpdateTripFlights}
            onNotify={onNotify}
          />

          <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '0 2px' }}>
            {t(lang, 'itinerary.dragHint')}
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            {visibleDays.map(({ day, idx: dIdx }) => {
              const color = getDayColor(dIdx);
              const stops = day.stops || [];
              const dayKm = computeDayDistanceKm(stops);
              const isRouting = routingDayIdx === dIdx;

              return (
                <DroppableDaySection key={day.id} dIdx={dIdx}>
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
                      {stops.length >= 2 && (
                        <button
                          type="button"
                          id={`real-route-day-${dIdx}-btn`}
                          className="btn btn-xs"
                          disabled={isRouting}
                          title={t(lang, 'routing.dayBtn')}
                          onClick={() => onFetchDayRealRoutes?.(dIdx)}
                        >
                          <Navigation size={11} />
                          <span>{isRouting ? t(lang, 'routing.loading') : t(lang, 'routing.dayBtn')}</span>
                        </button>
                      )}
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

                  <SortableContext
                    items={stops.map((s) => s.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="stop-list">
                      {stops.length === 0 ? (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 4px' }}>
                          {t(lang, 'itinerary.noStops')}
                        </div>
                      ) : (
                        stops.map((stop, sIdx) => {
                          const prev = sIdx > 0 ? stops[sIdx - 1] : null;
                          const mode = stop.modeFromPrev || 'rail';
                          const estKm =
                            prev && Number.isFinite(Number(prev.lat)) && Number.isFinite(Number(stop.lat))
                              ? haversineKm([Number(prev.lat), Number(prev.lng)], [Number(stop.lat), Number(stop.lng)])
                              : 0;
                          const legKey = prev ? buildLegCacheKey(mode, prev, stop) : '';
                          const realRoute = legKey ? realRoutesByLegKey?.[legKey] : null;
                          const legKm = realRoute?.distanceKm ?? estKm;
                          const legMin =
                            realRoute?.durationMin ?? estimateTransitMinutes(estKm, mode);

                          return (
                            <div key={stop.id}>
                              {sIdx > 0 && (
                                <div className="leg-connector">
                                  <button
                                    type="button"
                                    className="leg-chip num"
                                    title={t(lang, 'itinerary.switchModeHint')}
                                    onClick={() => {
                                      const nextIdx = (TRANSIT_MODES.indexOf(mode as TransitMode) + 1) % TRANSIT_MODES.length;
                                      onCycleLegMode(dIdx, stop.id, TRANSIT_MODES[nextIdx]);
                                    }}
                                  >
                                    <Route size={11} />
                                    <span>
                                      {t(lang, 'itinerary.legInfo', {
                                        km: Number(legKm).toFixed(1),
                                        min: legMin,
                                        mode: t(lang, `itinerary.modes.${mode}`),
                                      })}
                                    </span>
                                    {realRoute && (
                                      <span
                                        className="tag tag-green"
                                        style={{ fontSize: 9.5, padding: '0 5px', marginLeft: 3 }}
                                      >
                                        {realRoute.source === 'OSM-Rail'
                                          ? t(lang, 'routing.railBadge')
                                          : t(lang, 'routing.realBadge')}
                                      </span>
                                    )}
                                  </button>
                                </div>
                              )}

                              <SortableStopCard
                                lang={lang}
                                dIdx={dIdx}
                                sIdx={sIdx}
                                stop={stop}
                                stopsCount={stops.length}
                                color={color}
                                selectedStopId={selectedStopId}
                                ratesFromHkd={ratesFromHkd}
                                isStamped={stampedStopIdSet.has(stop.id)}
                                onMoveStop={onMoveStop}
                                onLocateStop={onLocateStop}
                                onOpenStopDetail={onOpenStopDetail}
                                onSendToWishlist={onSendToWishlist}
                                onOpenEditStop={onOpenEditStop}
                                onDeleteStop={onDeleteStop}
                                onStampStop={onStampStop}
                              />
                            </div>
                          );
                        })
                      )}
                    </div>
                  </SortableContext>
                </DroppableDaySection>
              );
            })}
          </DndContext>
        </>
      ) : (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong style={{ fontSize: 13.5 }}>{t(lang, 'itinerary.wishlist')}</strong>
          {wishlist.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t(lang, 'itinerary.noWishlist')}
            </p>
          ) : (
            wishlist.map((item) => (
              <div key={item.id} className="stop-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div className="stop-name">{item.name}</div>
                    {item.notes && (
                      <div style={{ marginTop: 4 }}>
                        <FormattedNoteLines text={item.notes} className="stop-notes" />
                      </div>
                    )}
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

      {importedTracks.length > 0 && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Route size={13} />
              <span>{t(lang, 'geoImport.tracksListTitle')} ({importedTracks.length})</span>
            </strong>
            <button
              type="button"
              className="btn btn-xs btn-danger"
              onClick={() => onClearImportedTracks?.()}
            >
              {t(lang, 'geoImport.clearTracks')}
            </button>
          </div>
          {importedTracks.map((trk) => (
            <div
              key={trk.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: '6px 8px',
                borderRadius: 7,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-light)',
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
                <span className="tag tag-blue num">
                  {trk.distanceKm != null ? String(trk.distanceKm) : ''} km
                </span>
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
