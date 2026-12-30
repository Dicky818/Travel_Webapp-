import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CloudSun,
  Compass,
  ExternalLink,
  Globe,
  Layers,
  MapPin,
  Plane,
  Radio,
  RefreshCw,
  Search,
  TowerControl,
  Wind,
} from 'lucide-react';
import { matchCityCoords } from '../data/japanCities';
import {
  buildAirportBoardLinks,
  decodeFlightCode,
  fetchAirportWeatherRisk,
  findNearestAirports,
  getAirportByCode,
  loadAirlinesAndAircraft,
  loadGlobalAirports,
  searchAirports,
} from '../services/airportService';
import { iso2ToFlag } from '../services/destinationGuideService';
import { t } from '../utils/i18n';

const POPULAR_AIRPORT_CHIPS = [
  'HKG',
  'NRT',
  'HND',
  'KIX',
  'CTS',
  'TPE',
  'ICN',
  'SIN',
  'BKK',
  'LHR',
  'CDG',
  'JFK',
  'SYD',
  'DXB',
];

function extractAirportIataFromString(raw) {
  const m = String(raw || '')
    .toUpperCase()
    .match(/\b([A-Z]{3})\b/);
  return m ? m[1] : '';
}

export default function AviationHubPanel({
  lang,
  trip,
  initialSubTab = 'flights',
  selectedAirportCode = '',
  showAirportsLayer = false,
  onToggleAirportsLayer,
  onLocatePlace,
}) {
  const [subTab, setSubTab] = useState(initialSubTab || 'flights');
  const [flightQuery, setFlightQuery] = useState('');

  // Global airports & airlines lazy stores
  const [airportStore, setAirportStore] = useState(null);
  const [airStore, setAirStore] = useState(null);
  const [storeLoading, setStoreLoading] = useState(true);

  // Airports search & selection
  const [airportSearch, setAirportSearch] = useState('');
  const [selectedIata, setSelectedIata] = useState(selectedAirportCode || '');

  // Live airport weather risk (Open-Meteo)
  const [weatherState, setWeatherState] = useState({ loading: false, data: null, error: false });

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (selectedAirportCode) {
      setSelectedIata(String(selectedAirportCode).toUpperCase());
      setAirportSearch('');
    }
  }, [selectedAirportCode]);

  useEffect(() => {
    let active = true;
    setStoreLoading(true);
    Promise.all([loadGlobalAirports(), loadAirlinesAndAircraft()])
      .then(([apStore, alStore]) => {
        if (!active) return;
        setAirportStore(apStore);
        setAirStore(alStore);
        setStoreLoading(false);
      })
      .catch(() => {
        if (active) setStoreLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const tripFlights = trip?.flights || [];

  // Derive trip-relevant airport codes (from trip.flights + nearest major hubs to trip region)
  const tripAirportCodes = useMemo(() => {
    const found = [];
    const seen = new Set();
    const pushCode = (code) => {
      if (!code || seen.has(code)) return;
      if (airportStore && !airportStore.byIata.has(code)) return;
      seen.add(code);
      found.push(code);
    };
    for (const fl of tripFlights) {
      pushCode(extractAirportIataFromString(fl.from));
      pushCode(extractAirportIataFromString(fl.to));
    }
    if (airportStore && trip) {
      const city = matchCityCoords(trip.region, trip.days);
      const nearest = findNearestAirports(city.lat, city.lng, airportStore, { limit: 3, preferMajor: true });
      nearest.forEach((ap) => pushCode(ap.iata));
    }
    return found.slice(0, 6);
  }, [trip, tripFlights, airportStore]);

  // Default selected airport to first trip-relevant airport (or HKG) once store loads
  useEffect(() => {
    if (!airportStore) return;
    if (selectedIata && getAirportByCode(selectedIata, airportStore)) return;
    const fallback = tripAirportCodes[0] || 'HKG';
    setSelectedIata(fallback);
  }, [airportStore, selectedIata, tripAirportCodes]);

  const selectedAirport = useMemo(
    () => getAirportByCode(selectedIata, airportStore),
    [selectedIata, airportStore],
  );

  const searchResults = useMemo(() => {
    const q = airportSearch.trim();
    if (!q || !airportStore) return [];
    return searchAirports(q, airportStore, 12);
  }, [airportSearch, airportStore]);

  // Fetch live Open-Meteo weather & flight risk whenever selectedAirport changes on Airports tab
  useEffect(() => {
    if (subTab !== 'airports' || !selectedAirport) return undefined;
    const ctrl = new AbortController();
    let active = true;
    setWeatherState({ loading: true, data: null, error: false });
    fetchAirportWeatherRisk(selectedAirport, false, ctrl.signal)
      .then((res) => {
        if (!active) return;
        setWeatherState({ loading: false, data: res, error: !res });
      })
      .catch(() => {
        if (active) setWeatherState({ loading: false, data: null, error: true });
      });
    return () => {
      active = false;
      ctrl.abort();
    };
  }, [subTab, selectedAirport?.iata]);

  const handleRefreshAirportWeather = () => {
    if (!selectedAirport) return;
    setWeatherState((prev) => ({ ...prev, loading: true, error: false }));
    fetchAirportWeatherRisk(selectedAirport, true)
      .then((res) => setWeatherState({ loading: false, data: res, error: !res }))
      .catch(() => setWeatherState({ loading: false, data: null, error: true }));
  };

  const quickFlightInfo = useMemo(
    () => decodeFlightCode(flightQuery, airStore),
    [flightQuery, airStore],
  );

  const quickChips = useMemo(() => {
    const merged = [...tripAirportCodes, ...POPULAR_AIRPORT_CHIPS];
    return Array.from(new Set(merged));
  }, [tripAirportCodes]);

  const airportLinks = useMemo(
    () => buildAirportBoardLinks(selectedAirport),
    [selectedAirport],
  );

  const renderRiskBanner = (wx) => {
    if (!wx?.risk) return null;
    const level = wx.risk.level;
    const toneClass =
      level === 'high' ? 'risk-high' : level === 'moderate' ? 'risk-moderate' : 'risk-low';
    const labelKey =
      level === 'high'
        ? 'aviation.wxRiskHigh'
        : level === 'moderate'
          ? 'aviation.wxRiskModerate'
          : 'aviation.wxRiskLow';
    return (
      <div className={`aviation-risk-banner ${toneClass}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
          {level === 'low' ? <CloudSun size={14} /> : <AlertTriangle size={14} />}
          <span>{t(lang, labelKey)}</span>
        </div>
        {wx.risk.reasons?.length > 0 && (
          <div className="pill-row" style={{ flexWrap: 'wrap', marginTop: 4 }}>
            {wx.risk.reasons.map((r) => (
              <span key={r} className="tag" style={{ background: 'rgba(255,255,255,0.75)' }}>
                {t(lang, `aviation.wxReason.${r}`)}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="pane-scroll">
      {/* Sub-tab header */}
      <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="panel-title">{t(lang, 'aviation.title')}</h2>
            <p className="panel-subtitle">
              {airportStore
                ? t(lang, 'aviation.subtitleWithCount', {
                    airports: airportStore.list.length.toLocaleString(),
                    airlines: Object.keys(airStore?.airlines || {}).length.toLocaleString(),
                  })
                : t(lang, 'aviation.subtitle')}
            </p>
          </div>
          <span className="tag tag-blue" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
            {t(lang, 'aviation.keylessBadge')}
          </span>
        </div>

        <div className="pill-row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div className="pill-row">
            <button
              type="button"
              id="aviation-subtab-flights"
              className={`pill-btn ${subTab === 'flights' ? 'active' : ''}`}
              onClick={() => setSubTab('flights')}
            >
              <Plane size={13} />
              <span>{t(lang, 'aviation.tabFlights')}</span>
            </button>
            <button
              type="button"
              id="aviation-subtab-airports"
              className={`pill-btn ${subTab === 'airports' ? 'active' : ''}`}
              onClick={() => setSubTab('airports')}
            >
              <TowerControl size={13} />
              <span>{t(lang, 'aviation.tabAirports')}</span>
            </button>
          </div>
          {onToggleAirportsLayer && (
            <button
              type="button"
              id="aviation-map-layer-btn"
              className={`pill-btn ${showAirportsLayer ? 'active' : ''}`}
              onClick={() => onToggleAirportsLayer(!showAirportsLayer)}
            >
              <Layers size={12} />
              <span>{t(lang, 'aviation.mapLayerBtn')}</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== LIVE FLIGHTS SUB-TAB ==================== */}
      {subTab === 'flights' && (
        <>
          {/* Quick Flight Number Status Lookup */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Search size={15} color="#0b5cab" />
              <h3 className="panel-title">{t(lang, 'aviation.flightLookupTitle')}</h3>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.flightLookupHint')}
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="aviation-flight-input"
                type="text"
                className="input num"
                value={flightQuery}
                onChange={(e) => setFlightQuery(e.target.value)}
                placeholder="CX504 / NH860 / JL26 / BA28 / SQ891"
              />
            </div>

            {quickFlightInfo && (
              <div
                id="aviation-flight-decoded"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '9px 10px',
                  borderRadius: 9,
                  background: '#f8fbff',
                  border: '1px solid #bfdbfe',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>
                    {quickFlightInfo.iataFlight}
                    {quickFlightInfo.airlineName && (
                      <span style={{ fontWeight: 600, color: '#0b5cab', marginLeft: 6 }}>
                        {lang === 'zh-HK' || lang === 'zh-CN'
                          ? quickFlightInfo.airlineZh || quickFlightInfo.airlineName
                          : quickFlightInfo.airlineName}
                      </span>
                    )}
                  </div>
                  {quickFlightInfo.icaoCallsign && quickFlightInfo.icaoCallsign !== quickFlightInfo.iataFlight && (
                    <span className="tag tag-blue num">ICAO: {quickFlightInfo.icaoCallsign}</span>
                  )}
                </div>

                <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                  <a
                    href={quickFlightInfo.fr24Url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-primary"
                  >
                    <span>Flightradar24 ({quickFlightInfo.iataFlight})</span>
                    <ExternalLink size={12} />
                  </a>
                  <a
                    href={quickFlightInfo.faUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    <span>FlightAware ({quickFlightInfo.icaoCallsign})</span>
                    <ExternalLink size={12} />
                  </a>
                  <a
                    href={quickFlightInfo.googleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    <span>Google Status</span>
                    <ExternalLink size={12} />
                  </a>
                  {quickFlightInfo.statusUrl && (
                    <a
                      href={quickFlightInfo.statusUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                    >
                      <span>{t(lang, 'aviation.airlineOfficialBtn')}</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active Trip Flights */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'aviation.tripFlightsTitle')}</strong>
              <span className="tag tag-blue num">{tripFlights.length}</span>
            </div>

            {tripFlights.length === 0 ? (
              <p className="panel-subtitle" style={{ margin: 0 }}>
                {t(lang, 'aviation.noTripFlights')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {tripFlights.map((fl) => {
                  const decoded = decodeFlightCode(fl.flightNo, airStore);
                  const fromIata = extractAirportIataFromString(fl.from);
                  const toIata = extractAirportIataFromString(fl.to);
                  return (
                    <div
                      key={fl.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ fontWeight: 800, color: '#0b5cab' }}>
                          <Plane size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                          {fl.flightNo}{' '}
                          {fl.airline || decoded?.airlineZh || decoded?.airlineName
                            ? `· ${fl.airline || (lang === 'zh-HK' || lang === 'zh-CN' ? decoded?.airlineZh || decoded?.airlineName : decoded?.airlineName)}`
                            : ''}
                        </div>
                        <div className="pill-row">
                          {decoded?.icaoCallsign && decoded.icaoCallsign !== decoded.iataFlight && (
                            <span className="tag num">{decoded.icaoCallsign}</span>
                          )}
                          <span className="tag tag-green">{fl.status || 'scheduled'}</span>
                        </div>
                      </div>
                      <div className="num" style={{ color: '#334155' }}>
                        {fl.from} → {fl.to} · {fl.date} {fl.depTime}
                        {fl.arrTime ? `–${fl.arrTime}` : ''}
                      </div>
                      <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                        {decoded && (
                          <>
                            <a href={decoded.fr24Url} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                              <span>Flightradar24</span>
                              <ExternalLink size={11} />
                            </a>
                            <a href={decoded.faUrl} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                              <span>FlightAware</span>
                              <ExternalLink size={11} />
                            </a>
                            <a href={decoded.googleUrl} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                              <span>Google</span>
                              <ExternalLink size={11} />
                            </a>
                            {decoded.statusUrl && (
                              <a href={decoded.statusUrl} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                                <span>{t(lang, 'aviation.airlineOfficialBtn')}</span>
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </>
                        )}
                        {fromIata && airportStore?.byIata.has(fromIata) && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => {
                              setSelectedIata(fromIata);
                              setSubTab('airports');
                            }}
                          >
                            <TowerControl size={11} />
                            <span>{fromIata}</span>
                          </button>
                        )}
                        {toIata && airportStore?.byIata.has(toIata) && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => {
                              setSelectedIata(toIata);
                              setSubTab('airports');
                            }}
                          >
                            <TowerControl size={11} />
                            <span>{toIata}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Phase 4 ADS-B Notice */}
          <div className="panel-card" style={{ background: '#f8fbff', borderColor: '#bfdbfe' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Radio size={14} color="#0b5cab" />
              <strong style={{ fontSize: 12.5, color: '#0b5cab' }}>{t(lang, 'aviation.phase4Title')}</strong>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.phase4Desc')}
            </p>
          </div>
        </>
      )}

      {/* ==================== GLOBAL AIRPORTS SUB-TAB ==================== */}
      {subTab === 'airports' && (
        <>
          {/* Global Airport Search & Quick Hubs */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <h3 className="panel-title">{t(lang, 'aviation.airportLookupTitle')}</h3>
              <a
                href="https://www.flightaware.com/live/cancelled/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-xs btn-primary"
              >
                <span>{t(lang, 'aviation.globalDelayBoard')}</span>
                <ExternalLink size={11} />
              </a>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.airportLookupHint')}
            </p>

            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }}
              />
              <input
                id="aviation-airport-input"
                type="text"
                className="input"
                style={{ paddingLeft: 30 }}
                value={airportSearch}
                onChange={(e) => setAirportSearch(e.target.value)}
                placeholder={t(lang, 'aviation.airportSearchPlaceholder')}
              />
            </div>

            {/* Instant Offline Search Results Dropdown */}
            {airportSearch.trim().length > 0 && (
              <div id="aviation-airport-results" className="aviation-search-list">
                {storeLoading ? (
                  <div style={{ padding: 8, fontSize: 12, color: '#64748b' }}>{t(lang, 'common.loading')}</div>
                ) : searchResults.length === 0 ? (
                  <div style={{ padding: 8, fontSize: 12, color: '#64748b' }}>
                    {t(lang, 'aviation.airportNoMatch')}
                  </div>
                ) : (
                  searchResults.map((ap) => (
                    <button
                      key={ap.iata}
                      type="button"
                      className={`aviation-search-item ${selectedAirport?.iata === ap.iata ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedIata(ap.iata);
                        setAirportSearch('');
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <span>{iso2ToFlag(ap.country)}</span>
                        <span className="tag tag-blue num" style={{ flexShrink: 0 }}>{ap.iata}</span>
                        {ap.icao && <span className="num" style={{ fontSize: 11, color: '#64748b' }}>{ap.icao}</span>}
                        <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ap.name}
                        </span>
                      </div>
                      <span style={{ fontSize: 11, color: '#64748b', flexShrink: 0 }}>
                        {ap.city || ap.country}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Trip-Relevant + Popular Global Hub Chips */}
            <div className="pill-scroll">
              {quickChips.map((code) => {
                const isTripHub = tripAirportCodes.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    id={`airport-chip-${code}`}
                    className={`pill-btn num ${selectedAirport?.iata === code ? 'active' : ''}`}
                    style={isTripHub && selectedAirport?.iata !== code ? { borderColor: '#93c5fd', color: '#0b5cab' } : undefined}
                    onClick={() => {
                      setSelectedIata(code);
                      setAirportSearch('');
                    }}
                  >
                    {isTripHub ? '★ ' : ''}
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Airport Detail & Operational Weather Card */}
          {storeLoading ? (
            <div className="panel-card">
              <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'common.loading')}</p>
            </div>
          ) : selectedAirport ? (
            <div
              id="aviation-airport-detail-card"
              className="panel-card"
              style={{ display: 'flex', flexDirection: 'column', gap: 11 }}
            >
              {/* Airport Identity Header */}
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className="tag tag-blue num" style={{ fontSize: 13, fontWeight: 900 }}>
                      {selectedAirport.iata}
                    </span>
                    {selectedAirport.icao && (
                      <span className="tag num" style={{ fontSize: 12 }}>
                        ICAO {selectedAirport.icao}
                      </span>
                    )}
                    <span className={`tag ${selectedAirport.size === 'L' ? 'tag-green' : ''}`}>
                      {t(lang, `aviation.airportSize.${selectedAirport.size}`)}
                    </span>
                  </div>
                  <h3 className="panel-title" style={{ fontSize: 15, lineHeight: 1.35 }}>
                    {iso2ToFlag(selectedAirport.country)} {selectedAirport.name}
                  </h3>
                  <p className="panel-subtitle" style={{ margin: '2px 0 0' }}>
                    {[selectedAirport.city, selectedAirport.country].filter(Boolean).join(', ')}
                    {selectedAirport.alias ? ` · ${selectedAirport.alias.split(' ').slice(0, 2).join(' ')}` : ''}
                  </p>
                </div>
                {onLocatePlace && (
                  <button
                    type="button"
                    id="aviation-airport-locate-btn"
                    className="btn btn-xs btn-primary"
                    style={{ flexShrink: 0 }}
                    onClick={() => {
                      if (onToggleAirportsLayer && !showAirportsLayer) {
                        onToggleAirportsLayer(true);
                      }
                      onLocatePlace({ lat: selectedAirport.lat, lng: selectedAirport.lng, zoom: 11.5 });
                    }}
                  >
                    <MapPin size={12} />
                    <span>{t(lang, 'aviation.locateAirportBtn')}</span>
                  </button>
                )}
              </div>

              {/* Technical Specs Grid */}
              <div className="grid-2" style={{ gap: 7 }}>
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'aviation.specRunways')}</div>
                  <div className="stat-val num" style={{ fontSize: 12.5 }}>
                    {selectedAirport.rwyCount > 0
                      ? `${selectedAirport.rwyCount} · ${selectedAirport.maxRwyM.toLocaleString()}m`
                      : '—'}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'aviation.specElevation')}</div>
                  <div className="stat-val num" style={{ fontSize: 12.5 }}>
                    {selectedAirport.elevFt.toLocaleString()} ft ({Math.round(selectedAirport.elevFt * 0.3048)}m)
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'aviation.specCoords')}</div>
                  <div className="stat-val num" style={{ fontSize: 11.5 }}>
                    {selectedAirport.lat.toFixed(4)}, {selectedAirport.lng.toFixed(4)}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">{t(lang, 'aviation.specTimezone')}</div>
                  <div className="stat-val num" style={{ fontSize: 11.5 }}>
                    {weatherState.data?.timezone || selectedAirport.country}
                  </div>
                </div>
              </div>

              {/* Live Airport Weather & Operational Takeoff/Landing Risk (Open-Meteo) */}
              <div
                id="aviation-airport-weather-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '10px 11px',
                  borderRadius: 9,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Wind size={14} color="#0b5cab" />
                    <strong style={{ fontSize: 12.5 }}>{t(lang, 'aviation.airportWxTitle')}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs"
                    disabled={weatherState.loading}
                    onClick={handleRefreshAirportWeather}
                  >
                    <RefreshCw size={11} />
                    <span>{t(lang, 'aviation.wxRefresh')}</span>
                  </button>
                </div>

                {weatherState.loading ? (
                  <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'common.loading')}</p>
                ) : weatherState.data ? (
                  <>
                    {renderRiskBanner(weatherState.data)}
                    <div className="grid-4" style={{ gap: 6 }}>
                      <div className="stat-box" style={{ padding: '6px 7px' }}>
                        <div className="stat-label">{t(lang, 'aviation.wxTemp')}</div>
                        <div className="stat-val num" style={{ fontSize: 13 }}>
                          {weatherState.data.tempC !== null ? `${weatherState.data.tempC}°C` : '—'}
                        </div>
                      </div>
                      <div className="stat-box" style={{ padding: '6px 7px' }}>
                        <div className="stat-label">{t(lang, 'aviation.wxWind')}</div>
                        <div className="stat-val num" style={{ fontSize: 12 }}>
                          {weatherState.data.windSpeedKmh}
                          {weatherState.data.windGustsKmh > weatherState.data.windSpeedKmh
                            ? `/${weatherState.data.windGustsKmh}`
                            : ''}{' '}
                          km/h {weatherState.data.windDir}
                        </div>
                      </div>
                      <div className="stat-box" style={{ padding: '6px 7px' }}>
                        <div className="stat-label">{t(lang, 'aviation.wxVisibility')}</div>
                        <div className="stat-val num" style={{ fontSize: 13 }}>
                          {weatherState.data.visibilityKm !== null
                            ? `${weatherState.data.visibilityKm} km`
                            : '—'}
                        </div>
                      </div>
                      <div className="stat-box" style={{ padding: '6px 7px' }}>
                        <div className="stat-label">{t(lang, 'aviation.wxPrecip')}</div>
                        <div className="stat-val num" style={{ fontSize: 12.5 }}>
                          {weatherState.data.snowfallCm > 0
                            ? `${weatherState.data.snowfallCm} cm ❄`
                            : `${weatherState.data.precipitationMm} mm`}
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: 10.5, color: '#64748b' }}>
                      {t(lang, 'aviation.wxSourceFooter', {
                        source: weatherState.data.source,
                        time: String(weatherState.data.observedAt || '').replace('T', ' ').slice(0, 16),
                      })}
                    </div>
                  </>
                ) : (
                  <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'aviation.wxUnavailable')}</p>
                )}
              </div>

              {/* Verified Live Delays, Cancellations & Official FIDS Links */}
              {airportLinks && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#334155' }}>
                    {t(lang, 'aviation.liveBoardsTitle')}
                  </div>
                  <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                    <a
                      href={airportLinks.fr24}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-primary"
                    >
                      <span>FR24 {selectedAirport.iata} {t(lang, 'aviation.airportDelaysBtn')}</span>
                      <ExternalLink size={12} />
                    </a>
                    <a
                      href={airportLinks.fa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                    >
                      <span>FlightAware ({selectedAirport.icao || selectedAirport.iata})</span>
                      <ExternalLink size={12} />
                    </a>
                    {airportLinks.homeUrl && (
                      <a
                        href={airportLinks.homeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm"
                      >
                        <Globe size={12} />
                        <span>{t(lang, 'aviation.officialFidsBtn')}</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                    {airportLinks.wikiUrl && (
                      <a
                        href={airportLinks.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm"
                      >
                        <Compass size={12} />
                        <span>Wikipedia</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#64748b' }}>
                    {t(lang, 'aviation.datasetAttribution', { date: airportStore?.generatedAt || '2026-12-30' })}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
