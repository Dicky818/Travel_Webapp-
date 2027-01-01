import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Clock,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Stamp,
  TrainFront,
  Trash2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { buildGourmetLinks } from '../data/gourmetData';
import { useDialogA11y } from '../hooks/useDialogA11y';
import {
  buildStationTimetableLinks,
  fetchStationPlatformsAndLines,
  findNearestJapanFacilities,
  type NearestFacilityHit,
  type NearestJapanFacilitiesSummary,
  type OsmPoi,
  type StationPlatformsAndLinesResult,
} from '../services/osmPoiApi';
import type {
  GourmetItem,
  LangCode,
  LocalizedText,
  PhotoFootprint,
  Stop,
  TripDay,
} from '../types/travel';
import { formatMoney } from '../utils/currency';
import { getMediaBlob } from '../utils/db';
import { pickLocalized, t } from '../utils/i18n';
import { getKonbiniBrandTheme } from '../utils/mapPinIcons';
import { parseFormattedNoteLines } from '../utils/noteFormatter';
import type { MapDetailPayload } from './map/mapTypes';

export interface AddPlaceToDayInput {
  id: string;
  name: string | LocalizedText;
  jpName?: string;
  category?: string;
  lat?: number;
  lng?: number;
  priceJpy?: number | string;
  area?: string;
  mustOrder?: string | LocalizedText;
  [key: string]: unknown;
}

export type DetailDrawerPayload =
  | {
      kind: 'stop';
      dayIndex: number;
      stopIndex: number;
      stop: Stop;
    }
  | {
      kind: 'gourmet';
      item: GourmetItem;
    }
  | {
      kind: 'osm';
      poi: OsmPoi;
      stationInfo?: StationPlatformsAndLinesResult | null;
    }
  | {
      kind: 'photo';
      photo: PhotoFootprint;
    }
  | MapDetailPayload;

export interface DetailDrawerProps {
  lang: LangCode;
  detail: DetailDrawerPayload | null | undefined;
  days: TripDay[];
  ratesFromHkd?: Record<string, number>;
  onClose: () => void;
  onEditStop: (dayIndex: number, stop: Stop) => void;
  onDeleteStop: (dayIndex: number, stopId: string) => void;
  onLogExpenseFromPlace: (name: string, estJpy: number, dayNumber: number) => void;
  onAddGourmetToDay: (item: AddPlaceToDayInput, dayIndex: number) => void;
  onToggleBookmark: (id: string) => void;
  onToggleVisited: (id: string) => void;
  onDeletePhotoFootprint?: (photo: PhotoFootprint) => void;
  onStampStop?: (dayIndex: number, stop: Stop) => void;
  stampedStopIds?: string[];
  savedGourmetIds: string[];
  visitedGourmetIds: string[];
}

interface NearbyFacilityRow {
  key: 'station' | 'konbini' | 'toilet';
  label: string;
  data: NearestFacilityHit;
}

interface StationDisplayLine {
  name: string;
  operator?: string;
  colour?: string;
  ref?: string;
  from?: string;
  to?: string;
}

function formatNearbyDistance(km: number | null | undefined): string {
  const val = Number(km || 0);
  if (val < 1) return `${Math.max(10, Math.round(val * 1000))} m`;
  return `${val.toFixed(2)} km`;
}

function renderNearbyFacilitiesCard(
  lang: LangCode,
  nearby: NearestJapanFacilitiesSummary | null,
) {
  if (!nearby) return null;
  const rawRows: Array<{
    key: 'station' | 'konbini' | 'toilet';
    label: string;
    data: NearestFacilityHit | null;
  }> = [
    { key: 'station', label: t(lang, 'detail.nearbyStation'), data: nearby.station },
    { key: 'konbini', label: t(lang, 'detail.nearbyKonbini'), data: nearby.konbini },
    { key: 'toilet', label: t(lang, 'detail.nearbyToilet'), data: nearby.toilet },
  ];
  const rows = rawRows.filter((r): r is NearbyFacilityRow => Boolean(r.data));

  if (rows.length === 0) return null;

  return (
    <div className="panel-card" id="nearby-offline-facilities-card">
      <div className="stat-label" style={{ marginBottom: 6 }}>
        {t(lang, 'detail.nearbyOfflineTitle')}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {rows.map((row) => (
          <div
            key={row.key}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              padding: '4px 6px',
              borderRadius: 6,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-light)',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <span style={{ color: 'var(--text-muted)', marginRight: 5 }}>{row.label}</span>
              <strong style={{ color: 'var(--text-primary)' }}>{row.data.name}</strong>
            </div>
            <span className="tag tag-green num" style={{ flexShrink: 0 }}>
              {formatNearbyDistance(row.data.distanceKm)} · {t(lang, 'detail.walkMin', { min: row.data.walkMin })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DetailDrawer({
  lang,
  detail,
  days,
  ratesFromHkd,
  onClose,
  onEditStop,
  onDeleteStop,
  onLogExpenseFromPlace,
  onAddGourmetToDay,
  onToggleBookmark,
  onToggleVisited,
  onDeletePhotoFootprint,
  onStampStop,
  stampedStopIds = [],
  savedGourmetIds,
  visitedGourmetIds,
}: DetailDrawerProps) {
  const [stationData, setStationData] = useState<StationPlatformsAndLinesResult | null>(null);
  const [stationLoading, setStationLoading] = useState(false);
  const [nearbyFacilities, setNearbyFacilities] = useState<NearestJapanFacilitiesSummary | null>(null);
  const [photoThumbUrl, setPhotoThumbUrl] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const isDrawerOpen = Boolean(
    detail && detail.kind !== 'airport' && detail.kind !== 'radar_aircraft',
  );
  useDialogA11y(isDrawerOpen, onClose, dialogRef);

  const osmPoi = detail?.kind === 'osm' ? detail.poi : null;
  const osmStationInfo = detail?.kind === 'osm' ? detail.stationInfo ?? null : null;
  const photoMediaId = detail?.kind === 'photo' ? detail.photo?.mediaId ?? null : null;
  const isStationOsm = Boolean(osmPoi && osmPoi.category === 'station');
  const targetLat =
    detail?.kind === 'stop'
      ? detail.stop?.lat
      : detail?.kind === 'gourmet'
        ? detail.item?.lat
        : null;
  const targetLng =
    detail?.kind === 'stop'
      ? detail.stop?.lng
      : detail?.kind === 'gourmet'
        ? detail.item?.lng
        : null;

  useEffect(() => {
    if (detail?.kind !== 'photo' || !photoMediaId) {
      setPhotoThumbUrl(null);
      return undefined;
    }
    let cancelled = false;
    setPhotoThumbUrl(null);
    getMediaBlob(photoMediaId)
      .then((rec) => {
        if (!cancelled) setPhotoThumbUrl(rec?.dataUrl || null);
      })
      .catch(() => {
        if (!cancelled) setPhotoThumbUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [detail?.kind, photoMediaId]);

  useEffect(() => {
    if (!isStationOsm || !osmPoi) {
      setStationData(null);
      setStationLoading(false);
      return undefined;
    }
    if (osmStationInfo) {
      setStationData(osmStationInfo);
      setStationLoading(false);
      return undefined;
    }
    let cancelled = false;
    setStationLoading(true);
    fetchStationPlatformsAndLines(osmPoi)
      .then((info) => {
        if (!cancelled) setStationData(info);
      })
      .finally(() => {
        if (!cancelled) setStationLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isStationOsm, osmPoi?.id, osmStationInfo]);

  useEffect(() => {
    const la = Number(targetLat);
    const ln = Number(targetLng);
    if (
      (detail?.kind !== 'stop' && detail?.kind !== 'gourmet') ||
      !Number.isFinite(la) ||
      !Number.isFinite(ln)
    ) {
      setNearbyFacilities(null);
      return undefined;
    }
    let cancelled = false;
    setNearbyFacilities(null);
    findNearestJapanFacilities(la, ln)
      .then((res) => {
        if (!cancelled) setNearbyFacilities(res);
      })
      .catch(() => {
        if (!cancelled) setNearbyFacilities(null);
      });
    return () => {
      cancelled = true;
    };
  }, [detail?.kind, targetLat, targetLng]);

  if (!detail || detail.kind === 'airport' || detail.kind === 'radar_aircraft') return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className="drawer-panel"
        id="stage2-detail-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <strong style={{ fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {detail.kind === 'stop'
                ? pickLocalized(detail.stop.name, lang)
                : detail.kind === 'gourmet'
                  ? pickLocalized(detail.item.name, lang)
                  : detail.kind === 'photo'
                    ? detail.photo.name || 'Photo'
                    : detail.poi.name}
            </strong>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {detail.kind === 'stop'
                ? `Day ${detail.dayIndex + 1} #${detail.stopIndex + 1} · ${t(lang, `itinerary.cat.${detail.stop.category || 'sight'}`)}`
                : detail.kind === 'gourmet'
                  ? `${detail.item.area} · Tabelog ★ ${detail.item.tabelogScore?.toFixed(2)}`
                  : detail.kind === 'photo'
                    ? t(lang, 'photos.detailSubtitle')
                    : `OSM · ${detail.poi.operator || detail.poi.brand || detail.poi.category.toUpperCase()}`}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label={t(lang, 'common.close')}
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {detail.kind === 'stop' && (
            <>
              <div className="grid-2">
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'itinerary.editor.time')}</div>
                  <div className="stat-val num">
                    {detail.stop.time || '--:--'} · {detail.stop.stayMin || 60}m
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'itinerary.estCost')}</div>
                  <div className="stat-val num">
                    ¥{Number(detail.stop.estJpy || 0).toLocaleString()} (
                    {formatMoney((Number(detail.stop.estJpy) || 0) / (ratesFromHkd?.JPY || 19.65), 'HKD')})
                  </div>
                </div>
              </div>

              {detail.stop.bookingCode && (
                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'detail.booking')}</div>
                  <div className="num" style={{ fontWeight: 700, marginTop: 3 }}>
                    {detail.stop.bookingCode}
                  </div>
                </div>
              )}

              {detail.stop.highlights && (
                <div className="stop-highlights" style={{ padding: '10px 12px' }}>
                  <div className="stop-highlights-title">📸 {t(lang, 'itinerary.highlightsTitle')}</div>
                  {parseFormattedNoteLines(detail.stop.highlights).map((ln, idx) => (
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
              )}

              {detail.stop.notes && (
                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'detail.notes')}</div>
                  <div className="stop-notes" style={{ marginTop: 5 }}>
                    {parseFormattedNoteLines(detail.stop.notes).map((ln, idx) => (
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
                </div>
              )}

              <div className="panel-card">
                <div className="stat-label">{t(lang, 'detail.coordinates')}</div>
                <div className="num" style={{ fontSize: 12, marginTop: 3 }}>
                  {Number(detail.stop.lat).toFixed(5)}, {Number(detail.stop.lng).toFixed(5)}
                </div>
              </div>

              {renderNearbyFacilitiesCard(lang, nearbyFacilities)}

              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="stat-label">{t(lang, 'detail.actions')}</div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${detail.stop.lat},${detail.stop.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  <MapPin size={14} />
                  <span>{t(lang, 'map.openGoogleMaps')}</span>
                  <ExternalLink size={12} />
                </a>
                {onStampStop && (
                  <button
                    type="button"
                    id="detail-stamp-stop-btn"
                    className="btn"
                    style={
                      stampedStopIds.includes(detail.stop.id)
                        ? {
                            borderColor: 'var(--live-green)',
                            color: 'var(--live-green-text)',
                            background: 'var(--live-green-bg)',
                            fontWeight: 700,
                          }
                        : { borderColor: 'var(--accent-text)', color: 'var(--accent-text)', fontWeight: 700 }
                    }
                    onClick={() => {
                      onStampStop(detail.dayIndex, detail.stop);
                      onClose();
                    }}
                  >
                    <Stamp size={14} />
                    <span>
                      {stampedStopIds.includes(detail.stop.id)
                        ? t(lang, 'passport.stampedBadge')
                        : t(lang, 'passport.stampStopBtn')}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onLogExpenseFromPlace(
                      pickLocalized(detail.stop.name, lang),
                      detail.stop.estJpy || 0,
                      detail.dayIndex + 1,
                    );
                    onClose();
                  }}
                >
                  <Wallet size={14} />
                  <span>{t(lang, 'detail.logExpense')}</span>
                </button>
                <div className="grid-2">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      onEditStop(detail.dayIndex, detail.stop);
                      onClose();
                    }}
                  >
                    <Pencil size={13} />
                    <span>{t(lang, 'common.edit')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      onDeleteStop(detail.dayIndex, detail.stop.id);
                      onClose();
                    }}
                  >
                    <Trash2 size={13} />
                    <span>{t(lang, 'detail.deleteStop')}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {detail.kind === 'gourmet' && (() => {
            const item = detail.item;
            const links = buildGourmetLinks(item);
            const isSaved = savedGourmetIds.includes(item.id);
            const isVisited = visitedGourmetIds.includes(item.id);
            return (
              <>
                <div className="grid-2">
                  <div className="stat-box">
                    <div className="stat-label">{t(lang, 'gourmet.tabelogRef')}</div>
                    <div className="stat-val num">★ {item.tabelogScore?.toFixed(2)}</div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-label">{t(lang, 'itinerary.estCost')}</div>
                    <div className="stat-val num">
                      ¥{Number(item.priceJpy).toLocaleString()} (
                      {formatMoney((Number(item.priceJpy) || 0) / (ratesFromHkd?.JPY || 19.65), 'HKD')})
                    </div>
                  </div>
                </div>

                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'gourmet.mustOrder')}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3 }}>
                    {pickLocalized(item.mustOrder, lang)}
                  </div>
                  <div className="stat-label" style={{ marginTop: 8 }}>
                    {t(lang, 'gourmet.hours')}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 2 }}>{item.hours}</div>
                </div>

                <div className="pill-row">
                  <a href={links.tabelog} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    {t(lang, 'gourmet.openTabelog')} <ExternalLink size={12} />
                  </a>
                  <a href={links.googleMaps} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    {t(lang, 'gourmet.openGmaps')} <ExternalLink size={12} />
                  </a>
                  <a href={links.openRice} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    {t(lang, 'gourmet.openOpenRice')} <ExternalLink size={12} />
                  </a>
                </div>

                <div className="grid-2">
                  <button
                    type="button"
                    className={`btn ${isSaved ? 'btn-primary' : ''}`}
                    onClick={() => onToggleBookmark(item.id)}
                  >
                    {isSaved ? t(lang, 'gourmet.bookmarked') : t(lang, 'gourmet.bookmark')}
                  </button>
                  <button
                    type="button"
                    className={`btn ${isVisited ? 'btn-live' : ''}`}
                    onClick={() => onToggleVisited(item.id)}
                  >
                    {t(lang, 'gourmet.visited')}
                  </button>
                </div>

                <div className="panel-card">
                  <div className="stat-label" style={{ marginBottom: 6 }}>
                    {t(lang, 'gourmet.addToDay')}
                  </div>
                  <div className="pill-row">
                    {(days || []).map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onAddGourmetToDay(item, idx);
                          onClose();
                        }}
                      >
                        <Utensils size={12} />
                        <span>Day {idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {renderNearbyFacilitiesCard(lang, nearbyFacilities)}
              </>
            );
          })()}

          {detail.kind === 'osm' && (() => {
            const poi = detail.poi;
            const isStation = poi.category === 'station';
            const isKonbini = poi.category === 'konbini';
            const stationLinks = isStation ? buildStationTimetableLinks(poi) : null;
            const konbiniTheme = isKonbini ? getKonbiniBrandTheme(poi) : null;

            return (
              <>
                {isKonbini && konbiniTheme && (
                  <div className="panel-card" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: konbiniTheme.bg,
                        color: '#ffffff',
                        fontWeight: 800,
                        fontSize: 11.5,
                      }}
                    >
                      {konbiniTheme.label}
                    </span>
                    <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                      {poi.brand || poi.name}
                    </span>
                  </div>
                )}

                {isStation && stationLinks && (
                  <>
                    {/* Station Metadata */}
                    <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <TrainFront size={15} color="var(--accent-text)" />
                        <strong style={{ fontSize: 13 }}>{t(lang, 'station.infoTitle')}</strong>
                      </div>
                      <div className="pill-row">
                        {poi.operator && <span className="tag tag-blue">{poi.operator}</span>}
                        {poi.network && <span className="tag">{poi.network}</span>}
                        {poi.stationRef && <span className="tag tag-amber num">{poi.stationRef}</span>}
                        {poi.wheelchair === 'yes' && <span className="tag tag-green">Wheelchair OK</span>}
                      </div>
                    </div>

                    {/* Real OSM Platforms */}
                    <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <strong style={{ fontSize: 13 }}>{t(lang, 'station.platformsTitle')}</strong>
                      {stationLoading ? (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {t(lang, 'map.stationLoading')}
                        </div>
                      ) : stationData && stationData.platforms.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                          {stationData.platforms.map((pf, idx) => (
                            <div
                              key={`${pf.ref}_${idx}`}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '6px 9px',
                                borderRadius: 7,
                                background: 'var(--bg-subtle)',
                                border: '1px solid var(--border-light)',
                                fontSize: 12,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                <span className="tag tag-blue num">{pf.ref}</span>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                  {pf.name || t(lang, 'station.platformItem', { ref: pf.ref })}
                                </span>
                              </div>
                              <div className="pill-row">
                                {pf.operator && <span className="tag">{pf.operator}</span>}
                                {pf.wheelchair === 'yes' && <span className="tag tag-green">♿</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                          {t(lang, 'station.noOsmPlatforms')}
                        </div>
                      )}
                    </div>

                    {/* Real OSM Passing Rail Lines */}
                    <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      <strong style={{ fontSize: 13 }}>{t(lang, 'station.linesTitle')}</strong>
                      {stationLoading ? (
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {t(lang, 'map.stationLoading')}
                        </div>
                      ) : (() => {
                        const displayLines: StationDisplayLine[] =
                          stationData && stationData.lines.length > 0
                            ? stationData.lines
                            : Array.isArray(poi.lines)
                              ? poi.lines.map((name) => ({
                                  name,
                                  operator: poi.operator || '',
                                  colour: '',
                                }))
                              : [];
                        return displayLines.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {displayLines.map((ln, idx) => {
                              const dotColor =
                                ln.colour && /^#?[0-9a-f]{3,6}$/i.test(ln.colour)
                                  ? ln.colour.startsWith('#')
                                    ? ln.colour
                                    : `#${ln.colour}`
                                  : 'var(--accent-primary)';
                              return (
                                <div
                                  key={`${ln.name}_${idx}`}
                                  style={{
                                    padding: '6px 9px',
                                    borderRadius: 7,
                                    background: 'var(--bg-subtle)',
                                    border: '1px solid var(--border-light)',
                                    borderLeft: `4px solid ${dotColor}`,
                                    fontSize: 12,
                                  }}
                                >
                                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                    {ln.name}
                                    {ln.ref ? ` (${ln.ref})` : ''}
                                  </div>
                                  {(ln.from || ln.to) && (
                                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                                      {ln.from || '?'} ↔ {ln.to || '?'}
                                    </div>
                                  )}
                                  {ln.operator && (
                                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>
                                      {ln.operator}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {t(lang, 'station.noOsmLines')}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Live Official Timetable Links (Pure Real Data Policy - Option 3B) */}
                    <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={14} color="var(--live-green)" />
                        <strong style={{ fontSize: 13 }}>{t(lang, 'station.liveTimetableTitle')}</strong>
                      </div>
                      <p style={{ margin: 0, fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                        {t(lang, 'station.liveTimetableDesc')}
                      </p>
                      <div className="grid-2">
                        <a
                          href={stationLinks.yahooTransit}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-live"
                        >
                          <span>Yahoo! 乗換案内</span>
                          <ExternalLink size={12} />
                        </a>
                        <a
                          href={stationLinks.navitime}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-primary"
                        >
                          <span>NAVITIME</span>
                          <ExternalLink size={12} />
                        </a>
                        <a
                          href={stationLinks.jorudan}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm"
                        >
                          <span>Jorudan</span>
                          <ExternalLink size={12} />
                        </a>
                        <a
                          href={stationLinks.googleMaps}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm"
                        >
                          <span>Google Maps</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    </div>
                  </>
                )}

                <div className="panel-card">
                  <div className="stat-label">{t(lang, 'detail.coordinates')}</div>
                  <div className="num" style={{ fontSize: 12.5, marginTop: 3 }}>
                    {poi.lat.toFixed(5)}, {poi.lng.toFixed(5)}
                  </div>
                  {poi.hours && (
                    <>
                      <div className="stat-label" style={{ marginTop: 8 }}>
                        {t(lang, 'detail.openHours')}
                      </div>
                      <div style={{ fontSize: 12 }}>{poi.hours}</div>
                    </>
                  )}
                </div>

                {!isStation && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                  >
                    <MapPin size={14} />
                    <span>{t(lang, 'map.openGoogleMaps')}</span>
                    <ExternalLink size={12} />
                  </a>
                )}

                <div className="panel-card">
                  <div className="stat-label" style={{ marginBottom: 6 }}>
                    {t(lang, 'itinerary.addStop')}
                  </div>
                  <div className="pill-row">
                    {(days || []).map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onAddGourmetToDay(
                            {
                              id: poi.id,
                              name: poi.name,
                              lat: poi.lat,
                              lng: poi.lng,
                              category:
                                poi.category === 'station' ||
                                poi.category === 'parking' ||
                                poi.category === 'locker' ||
                                poi.category === 'toilet'
                                  ? 'transit'
                                  : poi.category === 'restaurant' || poi.category === 'cafe'
                                    ? 'food'
                                    : poi.category === 'attraction' || poi.category === 'shrine'
                                      ? 'sight'
                                      : 'shopping',
                              priceJpy: 0,
                              area: poi.operator || poi.brand || 'OSM POI',
                              mustOrder: poi.hours || '',
                            },
                            idx,
                          );
                          onClose();
                        }}
                      >
                        <Plus size={12} />
                        <span>Day {idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}

          {detail.kind === 'photo' && (() => {
            const p = detail.photo;
            const photoDayIndex =
              p.dayIndex !== null && p.dayIndex !== undefined ? Number(p.dayIndex) : null;
            return (
              <>
                <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Camera size={16} color="var(--purple-text)" />
                    <div>
                      <strong style={{ fontSize: 13.5 }}>{p.name || 'Photo'}</strong>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {t(lang, 'photos.detailSubtitle')}
                        {photoDayIndex !== null && Number.isFinite(photoDayIndex)
                          ? ` · Day ${photoDayIndex + 1}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  {photoThumbUrl && (
                    <img
                      src={photoThumbUrl}
                      alt={p.name || 'Photo footprint'}
                      style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border-light)' }}
                    />
                  )}
                  <div className="grid-2">
                    <div>
                      <div className="stat-label">{t(lang, 'detail.coordinates')}</div>
                      <div className="num" style={{ fontSize: 12, marginTop: 2 }}>
                        {Number(p.lat).toFixed(5)}, {Number(p.lng).toFixed(5)}
                      </div>
                    </div>
                    {p.takenAt && (
                      <div>
                        <div className="stat-label">{t(lang, 'photos.takenAt')}</div>
                        <div className="num" style={{ fontSize: 12, marginTop: 2 }}>
                          {p.takenAt.replace('T', ' ')}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="panel-card">
                  <div className="stat-label" style={{ marginBottom: 6 }}>
                    {t(lang, 'itinerary.addStop')}
                  </div>
                  <div className="pill-row">
                    {(days || []).map((d, idx) => (
                      <button
                        key={d.id}
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          onAddGourmetToDay(
                            {
                              id: p.id,
                              name: String(p.name || 'Photo Spot').replace(/\.[^.]+$/, ''),
                              lat: p.lat,
                              lng: p.lng,
                              category: 'sight',
                              priceJpy: 0,
                              area: p.takenAt ? p.takenAt.slice(0, 10) : 'EXIF Photo',
                              mustOrder: '',
                            },
                            idx,
                          );
                          onClose();
                        }}
                      >
                        <Plus size={12} />
                        <span>Day {idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    <MapPin size={13} />
                    <span>{t(lang, 'map.openGoogleMaps')}</span>
                    <ExternalLink size={11} />
                  </a>
                  {onDeletePhotoFootprint && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        onDeletePhotoFootprint(p);
                        onClose();
                      }}
                    >
                      <Trash2 size={13} />
                      <span>{t(lang, 'photos.removeBtn')}</span>
                    </button>
                  )}
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
