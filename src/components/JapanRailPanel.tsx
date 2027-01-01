import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Plus,
  Route,
  Search,
  Ticket,
  TrainFront,
} from 'lucide-react';
import {
  CURATED_EXPRESS_TRAINS,
  JAPAN_RAIL_PASSES,
  POPULAR_RAIL_PAIRS,
  RAIL_CATEGORIES,
  estimateRailJourney,
  evaluatePassForRailLine,
  type RailCategoryId,
  type RailPassCoverage,
  type RailPassId,
  type RailStationStop,
} from '../data/japanRailData';
import {
  loadNationwideRailways,
  loadNationwideStations,
  normalizeJpQuery,
  resolveExpressRealSegments,
  type NationwideRailLine,
  type NationwideRailwaysDataset,
  type NationwideStation,
  type NationwideStationsDataset,
  type RailCategoryGroup,
} from '../services/japanRailService';
import { buildStationTimetableLinks, type OsmPoi } from '../services/osmPoiApi';
import type { GourmetItem, LangCode, NationwideRailToggles, TripDay } from '../types/travel';
import { formatMoney, type FxRatesMap } from '../utils/currency';
import { pickLocalized, t } from '../utils/i18n';
import type { RailHighlightPayload } from './map/mapTypes';

type RailSubTab = 'express' | 'lines' | 'stations' | 'estimator';
type ExpressCategoryFilter = 'all' | 'shinkansen' | 'jr' | 'private';

export interface RailPanelHighlight extends RailHighlightPayload {
  kind?: 'express' | 'line';
}

export type StationStopDraft = GourmetItem & {
  category?: string;
};

export interface JapanRailPanelProps {
  lang: LangCode;
  days?: TripDay[];
  ratesFromHkd?: FxRatesMap;
  nationwideRailToggles?: NationwideRailToggles;
  selectedRailHighlight?: RailPanelHighlight | null;
  onToggleNationwideRailLayer: (catId: RailCategoryId) => void;
  onSelectRailHighlight: (highlight: RailPanelHighlight | null) => void;
  onLocateStation?: (poi: OsmPoi) => void;
  onAddStationToDay: (item: StationStopDraft, dayIdx: number) => void;
}

interface PassStatusBadgeProps {
  lang: LangCode;
  status: RailPassCoverage | null | undefined;
}

function PassStatusBadge({ lang, status }: PassStatusBadgeProps) {
  if (!status || status === 'none') return null;
  if (status === 'covered') {
    return <span className="tag tag-green">{t(lang, 'rail.passCovered')}</span>;
  }
  if (status === 'supplement') {
    return <span className="tag tag-amber">{t(lang, 'rail.passSupplement')}</span>;
  }
  return <span className="tag tag-red">{t(lang, 'rail.passNotCovered')}</span>;
}

const EXPRESS_FILTER_CATEGORIES: readonly ExpressCategoryFilter[] = [
  'all',
  'shinkansen',
  'jr',
  'private',
];

function findStationsForLine(
  line: NationwideRailLine | undefined,
  allStations: NationwideStation[] | undefined,
): NationwideStation[] {
  if (!line || !allStations?.length) return [];
  const cleanTarget = String(line.n || '').trim();
  const exact = allStations.filter((st) => st.lines.some((ln) => ln === cleanTarget));
  if (exact.length > 0) return exact;
  return allStations.filter((st) =>
    st.lines.some((ln) => ln.includes(cleanTarget) || cleanTarget.includes(ln)),
  );
}

export default function JapanRailPanel({
  lang,
  days,
  ratesFromHkd,
  nationwideRailToggles,
  selectedRailHighlight,
  onToggleNationwideRailLayer,
  onSelectRailHighlight,
  onLocateStation,
  onAddStationToDay,
}: JapanRailPanelProps) {
  const [subTab, setSubTab] = useState<RailSubTab>('express'); // 'express' | 'lines' | 'stations' | 'estimator'
  const [selectedPass, setSelectedPass] = useState<RailPassId>('none');

  // Nationwide lazy-loaded data
  const [railwaysData, setRailwaysData] = useState<NationwideRailwaysDataset | null>(null);
  const [stationsData, setStationsData] = useState<NationwideStationsDataset | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Express filter
  const [expCat, setExpCat] = useState<ExpressCategoryFilter>('all');
  const [expQuery, setExpQuery] = useState('');

  // Lines browser filter
  const [lineCat, setLineCat] = useState<'all' | RailCategoryId>('shinkansen');
  const [lineQuery, setLineQuery] = useState('');
  const [expandedLineId, setExpandedLineId] = useState('');

  // Station search
  const [stationQuery, setStationQuery] = useState('');
  const [stationCat, setStationCat] = useState<'all' | RailCategoryId>('all');
  const [targetDayByStation, setTargetDayByStation] = useState<Record<string, number>>({});

  // Point-to-point estimator
  const [fromQuery, setFromQuery] = useState('東京');
  const [toQuery, setToQuery] = useState('京都');
  const [fromStation, setFromStation] = useState<RailStationStop | null>(POPULAR_RAIL_PAIRS[0].from);
  const [toStation, setToStation] = useState<RailStationStop | null>(POPULAR_RAIL_PAIRS[0].to);

  useEffect(() => {
    let active = true;
    setLoadingData(true);
    Promise.all([loadNationwideRailways(), loadNationwideStations()])
      .then(([rw, st]) => {
        if (!active) return;
        setRailwaysData(rw);
        setStationsData(st);
        setLoadError('');
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load nationwide rail data');
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const jpyPerHkd = ratesFromHkd?.JPY || 19.65;

  // Filtered Express Trains
  const filteredExpress = useMemo(() => {
    const q = normalizeJpQuery(expQuery);
    return CURATED_EXPRESS_TRAINS.filter((item) => {
      if (expCat !== 'all' && item.category !== expCat) return false;
      if (q) {
        const hay = normalizeJpQuery(
          `${pickLocalized(item.name, lang)} ${item.operator} ${item.route} ${item.searchKw}`,
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [expCat, expQuery, lang]);

  // Nationwide line category counts & filtered list
  const lineCounts = useMemo(() => {
    const counts: Record<RailCategoryGroup, number> = {
      shinkansen: 0,
      jr: 0,
      metro: 0,
      private: 0,
      other: 0,
    };
    (railwaysData?.lines || []).forEach((ln) => {
      counts[ln.catGroup] = (counts[ln.catGroup] || 0) + 1;
    });
    return counts;
  }, [railwaysData]);

  const filteredLines = useMemo(() => {
    const q = normalizeJpQuery(lineQuery);
    return (railwaysData?.lines || [])
      .filter((ln) => {
        if (lineCat !== 'all' && ln.catGroup !== lineCat) return false;
        if (q && !ln.searchKey.includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.st || 0) - (a.st || 0))
      .slice(0, 60);
  }, [railwaysData, lineCat, lineQuery]);

  // Helper: find real stations belonging to a nationwide railway line
  // Stations belonging to expanded line
  const expandedLineStations = useMemo(() => {
    if (!expandedLineId || !railwaysData || !stationsData) return [];
    const target = railwaysData.lines.find((l) => l.id === expandedLineId);
    return findStationsForLine(target, stationsData.stations).slice(0, 60);
  }, [expandedLineId, railwaysData, stationsData]);

  // Filtered nationwide stations (capped at 50 for crisp UI speed)
  const filteredStations = useMemo(() => {
    if (!stationsData?.stations) return [];
    const q = normalizeJpQuery(stationQuery);
    const list = stationsData.stations.filter((st) => {
      if (stationCat !== 'all' && st.catGroup !== stationCat) return false;
      if (!q) {
        return st.lines.length >= 3 || st.catGroup === 'shinkansen';
      }
      return st.searchKey.includes(q);
    });
    return list
      .sort((a, b) => {
        if (q) {
          const aExact = normalizeJpQuery(a.name) === q ? 1 : 0;
          const bExact = normalizeJpQuery(b.name) === q ? 1 : 0;
          if (aExact !== bExact) return bExact - aExact;
        }
        return b.lines.length - a.lines.length;
      })
      .slice(0, 45);
  }, [stationsData, stationQuery, stationCat]);

  // Autocomplete candidates for estimator
  const fromMatches = useMemo(() => {
    const q = normalizeJpQuery(fromQuery);
    if (!q || q === normalizeJpQuery(fromStation?.name) || !stationsData?.stations) return [];
    return stationsData.stations.filter((s) => s.searchKey.includes(q)).slice(0, 6);
  }, [fromQuery, fromStation, stationsData]);

  const toMatches = useMemo(() => {
    const q = normalizeJpQuery(toQuery);
    if (!q || q === normalizeJpQuery(toStation?.name) || !stationsData?.stations) return [];
    return stationsData.stations.filter((s) => s.searchKey.includes(q)).slice(0, 6);
  }, [toQuery, toStation, stationsData]);

  const journeyEstimate = useMemo(
    () => estimateRailJourney(fromStation, toStation, jpyPerHkd),
    [fromStation, toStation, jpyPerHkd],
  );

  const handleLocateNationwideStation = (st: NationwideStation) => {
    onLocateStation?.({
      id: st.id,
      osmId: st.id,
      category: 'station',
      name: st.name,
      jpName: st.jpName || st.name,
      enName: st.enName || '',
      brand: '',
      operator: st.operator,
      network: st.lines.slice(0, 3).join(' · '),
      lines: st.lines,
      lat: st.lat,
      lng: st.lng,
      stationRef: '',
      stationType: st.rawCat || '',
      wheelchair: '',
      hours: '',
    });
  };

  return (
    <div className="pane-scroll">
      {/* Header + Rail Pass Selector + Nationwide Map Layer Quick Toggles */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">{t(lang, 'rail.title')}</h2>
            <p className="panel-subtitle">
              {railwaysData && stationsData
                ? t(lang, 'rail.statsSubtitle', {
                    lines: railwaysData.lines.length,
                    stations: stationsData.total.toLocaleString(),
                  })
                : t(lang, 'rail.subtitle')}
            </p>
          </div>
          {selectedRailHighlight && (
            <button
              type="button"
              className="btn btn-xs btn-danger"
              onClick={() => onSelectRailHighlight(null)}
            >
              {t(lang, 'rail.clearHighlight')}
            </button>
          )}
        </div>

        {/* Rail Pass Selector (NAVITIME Style) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
            <Ticket size={13} color="var(--accent-text)" />
            <span>{t(lang, 'rail.passLabel')}</span>
          </span>
          <select
            id="rail-pass-select"
            className="select"
            style={{ flex: 1, minWidth: 200 }}
            value={selectedPass}
            onChange={(e) => setSelectedPass(e.target.value as RailPassId)}
          >
            {JAPAN_RAIL_PASSES.map((p) => (
              <option key={p.id} value={p.id}>
                {pickLocalized(p.name, lang)}
              </option>
            ))}
          </select>
        </div>

        {/* Nationwide Map Overlay Quick Switches */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Layers size={12} />
            <span>{t(lang, 'rail.mapOverlayLabel')}</span>
          </span>
          {RAIL_CATEGORIES.map((cat) => {
            const on = Boolean(nationwideRailToggles?.[cat.id]);
            return (
              <button
                key={cat.id}
                type="button"
                id={`rail-map-toggle-${cat.id}`}
                className={`pill-btn ${on ? 'active' : ''}`}
                style={on ? { background: cat.color, borderColor: cat.color } : undefined}
                onClick={() => onToggleNationwideRailLayer(cat.id)}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: on ? '#ffffff' : cat.color,
                    display: 'inline-block',
                  }}
                />
                <span>{t(lang, `rail.cat.${cat.id}`)}</span>
              </button>
            );
          })}
        </div>

        {/* 4 Sub-Tabs */}
        <div className="pill-row">
          <button
            type="button"
            id="rail-subtab-express"
            className={`pill-btn ${subTab === 'express' ? 'active' : ''}`}
            onClick={() => setSubTab('express')}
          >
            <TrainFront size={12} />
            <span>{t(lang, 'rail.tabExpress')}</span>
          </button>
          <button
            type="button"
            id="rail-subtab-lines"
            className={`pill-btn ${subTab === 'lines' ? 'active' : ''}`}
            onClick={() => setSubTab('lines')}
          >
            <Route size={12} />
            <span>{t(lang, 'rail.tabLines')}</span>
          </button>
          <button
            type="button"
            id="rail-subtab-stations"
            className={`pill-btn ${subTab === 'stations' ? 'active' : ''}`}
            onClick={() => setSubTab('stations')}
          >
            <MapPin size={12} />
            <span>{t(lang, 'rail.tabStations')}</span>
          </button>
          <button
            type="button"
            id="rail-subtab-estimator"
            className={`pill-btn ${subTab === 'estimator' ? 'active' : ''}`}
            onClick={() => setSubTab('estimator')}
          >
            <Compass size={12} />
            <span>{t(lang, 'rail.tabEstimator')}</span>
          </button>
        </div>

        {loadError && (
          <div style={{ fontSize: 11.5, color: 'var(--danger-red)' }}>{loadError}</div>
        )}
      </div>

      {/* TAB 1: Shinkansen & Limited Express */}
      {subTab === 'express' && (
        <>
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--text-muted)' }} />
              <input
                className="input"
                style={{ paddingLeft: 28 }}
                value={expQuery}
                onChange={(e) => setExpQuery(e.target.value)}
                placeholder={t(lang, 'rail.searchExpressPlaceholder')}
              />
            </div>
            <div className="pill-row">
              {EXPRESS_FILTER_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`pill-btn ${expCat === c ? 'active' : ''}`}
                  onClick={() => setExpCat(c)}
                >
                  {c === 'all' ? t(lang, 'common.all') : t(lang, `rail.cat.${c}`)}
                </button>
              ))}
            </div>
          </div>

          {filteredExpress.map((tr) => {
            const passStatus = evaluatePassForRailLine(selectedPass, tr);
            const isHighlighted = selectedRailHighlight?.id === tr.id;
            const firstStop = tr.stops[0];
            const lastStop = tr.stops[tr.stops.length - 1];
            const yahooRoute = `https://transit.yahoo.co.jp/search/result?from=${encodeURIComponent(firstStop.name)}&to=${encodeURIComponent(lastStop.name)}`;
            const navitimeRoute = `https://www.navitime.co.jp/transfer/searchlist?orvStationName=${encodeURIComponent(firstStop.name)}&dnvStationName=${encodeURIComponent(lastStop.name)}`;

            return (
              <div
                key={tr.id}
                className="panel-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                  borderLeft: `4px solid ${tr.color}`,
                  background: isHighlighted ? 'var(--bg-selected)' : 'var(--bg-surface)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                      {pickLocalized(tr.name, lang)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      {tr.operator} · {tr.route}
                    </div>
                  </div>
                  <div className="pill-row" style={{ flexShrink: 0 }}>
                    <span className="tag" style={{ background: `${tr.color}18`, color: tr.color }}>
                      {t(lang, `rail.cat.${tr.category}`)}
                    </span>
                    <PassStatusBadge lang={lang} status={passStatus} />
                  </div>
                </div>

                <div className="pill-row" style={{ fontSize: 11.5 }}>
                  <span className="tag tag-blue num">{tr.duration}</span>
                  <span className="tag">{pickLocalized(tr.frequency, lang)}</span>
                  <span className="tag tag-amber num">
                    ¥{tr.fareJpy.toLocaleString()} ({formatMoney(tr.fareJpy / jpyPerHkd, 'HKD')})
                  </span>
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', background: 'var(--bg-subtle)', padding: '5px 8px', borderRadius: 6 }}>
                  {pickLocalized(tr.reservationNote, lang)}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <div className="pill-row">
                    <a href={yahooRoute} target="_blank" rel="noopener noreferrer" className="btn btn-xs btn-live">
                      Yahoo! {t(lang, 'map.timetableShort')} <ExternalLink size={10} />
                    </a>
                    <a href={navitimeRoute} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                      NAVITIME <ExternalLink size={10} />
                    </a>
                    <a href={tr.bookUrl} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                      {tr.bookLabel} <ExternalLink size={10} />
                    </a>
                  </div>

                  <button
                    type="button"
                    className={`btn btn-xs ${isHighlighted ? 'btn-primary' : ''}`}
                    onClick={async () => {
                      if (isHighlighted) {
                        onSelectRailHighlight(null);
                        return;
                      }
                      const rw = railwaysData || (await loadNationwideRailways().catch(() => null));
                      const resolved = resolveExpressRealSegments(
                        {
                          realTrackLegs: tr.realTrackLegs,
                          stops: tr.stops.map((s) => ({ ...s })),
                        },
                        rw,
                      );
                      onSelectRailHighlight({
                        kind: 'express',
                        id: tr.id,
                        name: pickLocalized(tr.name, lang),
                        operator: tr.operator,
                        color: tr.color,
                        stops: tr.stops.map((s) => ({
                          ...s,
                          operator: tr.operator,
                          network: pickLocalized(tr.name, lang),
                        })),
                        segments: resolved.segments,
                        bb: resolved.bb ?? undefined,
                      });
                    }}
                  >
                    <MapPin size={11} />
                    <span>{t(lang, 'rail.showOnMap')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* TAB 2: Nationwide 4-Category Line Browser (JR / Private / Metro / Shinkansen / Other) */}
      {subTab === 'lines' && (
        <>
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--text-muted)' }} />
              <input
                id="rail-lines-search-input"
                className="input"
                style={{ paddingLeft: 28 }}
                value={lineQuery}
                onChange={(e) => setLineQuery(e.target.value)}
                placeholder={t(lang, 'rail.searchLinePlaceholder')}
              />
            </div>

            <div className="pill-row">
              {RAIL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  id={`rail-line-cat-${cat.id}`}
                  className={`pill-btn ${lineCat === cat.id ? 'active' : ''}`}
                  style={lineCat === cat.id ? { background: cat.color, borderColor: cat.color } : undefined}
                  onClick={() => setLineCat(cat.id)}
                >
                  <span>{t(lang, `rail.cat.${cat.id}`)}</span>
                  <span className="num" style={{ opacity: 0.85 }}>
                    ({lineCounts[cat.id] || 0})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {loadingData && !railwaysData ? (
            <div className="panel-card" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t(lang, 'common.loading')}
            </div>
          ) : (
            filteredLines.map((ln) => {
              const passStatus = evaluatePassForRailLine(selectedPass, {
                ...ln,
                bb: ln.bb ?? undefined,
              });
              const isHighlighted = selectedRailHighlight?.id === ln.id;
              const isExpanded = expandedLineId === ln.id;
              return (
                <div
                  key={ln.id}
                  className="panel-card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    borderLeft: `4px solid ${ln.color}`,
                    background: isHighlighted ? 'var(--bg-selected)' : 'var(--bg-surface)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>{ln.n}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {ln.o} · {ln.st} {t(lang, 'rail.stationsUnit')} · {ln.km} km
                      </div>
                    </div>
                    <div className="pill-row" style={{ flexShrink: 0 }}>
                      <PassStatusBadge lang={lang} status={passStatus} />
                      <button
                        type="button"
                        className={`btn btn-xs ${isHighlighted ? 'btn-primary' : ''}`}
                        onClick={() => {
                          const lineStations = findStationsForLine(ln, stationsData?.stations || []).map(
                            (st) => ({
                              id: st.id,
                              name: st.name,
                              jpName: st.jpName || st.name,
                              enName: st.enName || '',
                              operator: st.operator || ln.o,
                              network: st.lines?.slice(0, 3).join(' · ') || ln.n,
                              lines: st.lines || [ln.n],
                              lat: st.lat,
                              lng: st.lng,
                            }),
                          );
                          onSelectRailHighlight(
                            isHighlighted
                              ? null
                              : {
                                  kind: 'line',
                                  id: ln.id,
                                  name: ln.n,
                                  operator: ln.o,
                                  color: ln.color,
                                  stops: lineStations,
                                  segments: ln.segments,
                                  bb: ln.bb ?? undefined,
                                },
                          );
                          setExpandedLineId(isExpanded ? '' : ln.id);
                        }}
                      >
                        <MapPin size={11} />
                        <span>{t(lang, 'rail.showOnMap')}</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div style={{ paddingTop: 6, borderTop: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                        {t(lang, 'rail.lineStationsTitle')} ({expandedLineStations.length})
                      </div>
                      {expandedLineStations.length > 0 ? (
                        <div className="pill-row">
                          {expandedLineStations.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              className="pill-btn"
                              onClick={() => handleLocateNationwideStation(st)}
                            >
                              {st.name}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {t(lang, 'rail.noLineStations')}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </>
      )}

      {/* TAB 3: Nationwide 9,257-Station Search */}
      {subTab === 'stations' && (
        <>
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: 'var(--text-muted)' }} />
              <input
                id="rail-station-search-input"
                className="input"
                style={{ paddingLeft: 28 }}
                value={stationQuery}
                onChange={(e) => setStationQuery(e.target.value)}
                placeholder={t(lang, 'rail.searchStationPlaceholder')}
              />
            </div>

            <div className="pill-row">
              <button
                type="button"
                className={`pill-btn ${stationCat === 'all' ? 'active' : ''}`}
                onClick={() => setStationCat('all')}
              >
                {t(lang, 'common.all')}
              </button>
              {RAIL_CATEGORIES.slice(0, 4).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`pill-btn ${stationCat === cat.id ? 'active' : ''}`}
                  onClick={() => setStationCat(cat.id)}
                >
                  {t(lang, `rail.cat.${cat.id}`)}
                </button>
              ))}
            </div>
          </div>

          {loadingData && !stationsData ? (
            <div className="panel-card" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t(lang, 'common.loading')}
            </div>
          ) : (
            filteredStations.map((st) => {
              const links = buildStationTimetableLinks({ jpName: st.name, lat: st.lat, lng: st.lng });
              const targetDay = targetDayByStation[st.id] ?? 0;
              return (
                <div key={st.id} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                        {st.name} {st.enName ? <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: 11.5 }}>({st.enName})</span> : null}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {st.operator || t(lang, `rail.cat.${st.catGroup}`)}
                      </div>
                    </div>
                    <span className="tag tag-blue">{t(lang, `rail.cat.${st.catGroup}`)}</span>
                  </div>

                  {st.lines.length > 0 && (
                    <div className="pill-row">
                      {st.lines.slice(0, 6).map((ln, idx) => (
                        <span key={idx} className="tag">
                          {ln}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingTop: 4, borderTop: '1px solid var(--border-light)' }}>
                    <div className="pill-row">
                      <button
                        type="button"
                        className="btn btn-xs btn-primary"
                        onClick={() => handleLocateNationwideStation(st)}
                      >
                        <MapPin size={11} />
                        <span>{t(lang, 'rail.locateAndPlatforms')}</span>
                      </button>
                      <a href={links.yahooTransit} target="_blank" rel="noopener noreferrer" className="btn btn-xs btn-live">
                        Yahoo! <ExternalLink size={10} />
                      </a>
                      <a href={links.navitime} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                        NAVITIME <ExternalLink size={10} />
                      </a>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <select
                        className="select select-compact"
                        value={targetDay}
                        onChange={(e) =>
                          setTargetDayByStation((prev) => ({ ...prev, [st.id]: Number(e.target.value) }))
                        }
                      >
                        {(days || []).map((d, idx) => (
                          <option key={d.id} value={idx}>
                            Day {idx + 1}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() =>
                          onAddStationToDay(
                            {
                              id: st.id,
                              name: `${st.name}駅`,
                              lat: st.lat,
                              lng: st.lng,
                              category: 'transit',
                              priceJpy: 0,
                              area: st.operator,
                              mustOrder: st.lines.slice(0, 3).join(' / '),
                            },
                            targetDay,
                          )
                        }
                      >
                        <Plus size={11} />
                        <span>{t(lang, 'gourmet.addToDay')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </>
      )}

      {/* TAB 4: Point-to-Point Station Estimator */}
      {subTab === 'estimator' && (
        <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: 13.5 }}>{t(lang, 'rail.estimatorTitle')}</strong>

          <div className="pill-row">
            {POPULAR_RAIL_PAIRS.map((pair, idx) => (
              <button
                key={idx}
                type="button"
                className="pill-btn"
                onClick={() => {
                  setFromStation(pair.from);
                  setToStation(pair.to);
                  setFromQuery(pair.from.name);
                  setToQuery(pair.to.name);
                }}
              >
                {pair.label}
              </button>
            ))}
          </div>

          <div className="grid-2">
            <div>
              <label className="form-label">{t(lang, 'rail.fromStation')}</label>
              <input
                className="input"
                value={fromQuery}
                onChange={(e) => setFromQuery(e.target.value)}
                placeholder="東京 / Shinjuku"
              />
              {fromMatches.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
                  {fromMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="dropdown-item"
                      style={{ border: '1px solid var(--border-light)', padding: '4px 7px' }}
                      onClick={() => {
                        setFromStation(m);
                        setFromQuery(m.name);
                      }}
                    >
                      <span>{m.name}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{m.operator}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="form-label">{t(lang, 'rail.toStation')}</label>
              <input
                className="input"
                value={toQuery}
                onChange={(e) => setToQuery(e.target.value)}
                placeholder="京都 / Sapporo"
              />
              {toMatches.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
                  {toMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="dropdown-item"
                      style={{ border: '1px solid var(--border-light)', padding: '4px 7px' }}
                      onClick={() => {
                        setToStation(m);
                        setToQuery(m.name);
                      }}
                    >
                      <span>{m.name}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{m.operator}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pill-row">
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => {
                setFromStation(toStation);
                setToStation(fromStation);
                setFromQuery(toStation?.name || '');
                setToQuery(fromStation?.name || '');
              }}
            >
              <ArrowLeftRight size={12} />
              <span>{t(lang, 'rail.swapStations')}</span>
            </button>

            {fromStation && toStation && (
              <button
                type="button"
                className="btn btn-xs btn-primary"
                onClick={() =>
                  onSelectRailHighlight({
                    kind: 'express',
                    id: `pair_${fromStation.name}_${toStation.name}`,
                    name: `${fromStation.name} ↔ ${toStation.name}`,
                    color: '#0b5cab',
                    stops: [fromStation, toStation],
                    segments: [[[fromStation.lat, fromStation.lng], [toStation.lat, toStation.lng]]],
                  })
                }
              >
                <MapPin size={11} />
                <span>{t(lang, 'rail.showOnMap')}</span>
              </button>
            )}
          </div>

          {journeyEstimate && fromStation && toStation && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="num" style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 700 }}>
                {fromStation.name} ↔ {toStation.name} · {t(lang, 'rail.estDistance')}: ~{journeyEstimate.railKm} km
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {journeyEstimate.options.map((opt) => (
                  <div
                    key={opt.mode}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-light)',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 12.5 }}>{t(lang, `rail.mode.${opt.mode}`)}</strong>
                      <div className="num" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        ~{opt.mins} {t(lang, 'common.min')}
                      </div>
                    </div>
                    <div className="num" style={{ textAlign: 'right' }}>
                      <strong style={{ fontSize: 13 }}>¥{opt.jpy.toLocaleString()}</strong>
                      <div style={{ fontSize: 11, color: 'var(--accent-text)' }}>
                        {formatMoney(opt.hkd, 'HKD')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pill-row">
                <a href={journeyEstimate.links.yahoo} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-live">
                  Yahoo! 乗換案内 <ExternalLink size={12} />
                </a>
                <a href={journeyEstimate.links.navitime} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-primary">
                  NAVITIME <ExternalLink size={12} />
                </a>
                <a href={journeyEstimate.links.googleMaps} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                  Google Maps <ExternalLink size={12} />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
