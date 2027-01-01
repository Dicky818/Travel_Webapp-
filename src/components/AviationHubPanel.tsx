import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CloudSun,
  Compass,
  Edit3,
  ExternalLink,
  Globe,
  Layers,
  MapPin,
  Plane,
  Plus,
  Radio,
  RefreshCw,
  Route,
  Search,
  Ticket,
  TowerControl,
  Trash2,
  Upload,
  Wind,
  X,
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
  type AirlinesAircraftStore,
  type AirportRecord,
  type AirportStore,
  type AirportWeatherRiskData,
} from '../services/airportService';
import {
  estimateFlightDurationMin,
  lookupAircraftByIcao24OrReg,
  lookupFlightRouteByCallsign,
  searchAircraftEncyclopedia,
  type AdsbAircraftInfo,
  type AdsbFlightRoute,
  type LiveAdsbAircraft,
} from '../services/aviationApi';
import { iso2ToFlag } from '../services/destinationGuideService';
import type {
  AdsbStatus,
  AviationSubTabId,
  FlightRecord,
  LangCode,
  Trip,
} from '../types/travel';
import { deleteMediaBlob, saveMediaBlob } from '../utils/db';
import { haversineKm } from '../utils/geo';
import { t } from '../utils/i18n';
import type { FlightArcInput } from '../utils/mapStyleBuilder';
import { compressBoardingPassImage } from '../utils/boardingPassImage';
import BoardingPassModal from './BoardingPassModal';

const POPULAR_AIRPORT_CHIPS: readonly string[] = [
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

export type FlightStatus =
  | 'scheduled'
  | 'on_time'
  | 'boarding'
  | 'delayed'
  | 'cancelled'
  | 'landed';

const FLIGHT_STATUS_OPTIONS: readonly FlightStatus[] = [
  'scheduled',
  'on_time',
  'boarding',
  'delayed',
  'cancelled',
  'landed',
];

export interface AviationAdsbStatus extends Partial<AdsbStatus> {
  retryAfterSec?: number;
}

export interface AviationLocatePlaceTarget {
  lat: number;
  lng: number;
  zoom?: number;
}

interface FlightDraft {
  id: string;
  flightNo: string;
  airline: string;
  from: string;
  to: string;
  date: string;
  depTime: string;
  arrTime: string;
  status: string;
  delayMin: string | number;
  terminal: string;
  gate: string;
  aircraftType: string;
  bookingRef: string;
  boardingPassMediaId: string;
  boardingPassNote: string;
}

interface RouteLookupState {
  loading: boolean;
  data: AdsbFlightRoute | null;
  error: boolean;
}

interface LiveAircraftInfoState {
  loading: boolean;
  data: AdsbAircraftInfo | null;
  route: AdsbFlightRoute | null;
  error: boolean;
}

interface AirportWeatherState {
  loading: boolean;
  data: AirportWeatherRiskData | null;
  error: boolean;
}

export interface AviationHubPanelProps {
  lang: LangCode;
  trip?: Trip | null;
  initialSubTab?: AviationSubTabId;
  selectedAirportCode?: string;
  selectedRadarAircraft?: LiveAdsbAircraft | null;
  onClearSelectedRadarAircraft?: () => void;
  showAirportsLayer?: boolean;
  onToggleAirportsLayer?: (next: boolean) => void;
  showAdsbRadar?: boolean;
  onToggleAdsbRadar?: (next: boolean) => void;
  adsbStatus?: AviationAdsbStatus;
  onRefreshAdsbRadar?: () => void;
  showFlightArcs?: boolean;
  onToggleFlightArcs?: (next: boolean) => void;
  previewFlightArc?: FlightArcInput | null;
  onSetPreviewFlightArc?: (arc: FlightArcInput | null) => void;
  onLocatePlace?: (target: AviationLocatePlaceTarget) => void;
  onFitFlightArc?: (arc: FlightArcInput) => void;
  onUpdateTripFlights?: (nextFlights: FlightRecord[]) => void;
  onNotify?: (message: string) => void;
}

function strField(val: unknown): string {
  return typeof val === 'string' ? val : val == null ? '' : String(val);
}

function extractAirportIataFromString(raw: unknown): string {
  const m = String(raw || '')
    .toUpperCase()
    .match(/\b([A-Z]{3})\b/);
  return m ? m[1] : '';
}

function formatDurationHm(totalMin: number): string {
  const m = Math.max(0, Math.round(Number(totalMin) || 0));
  if (!m) return '';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${String(rem).padStart(2, '0')}m` : `${rem}m`;
}

function getStatusTagClass(status: string): string {
  if (status === 'cancelled') return 'tag tag-red';
  if (status === 'delayed') return 'tag tag-amber';
  if (status === 'boarding') return 'tag tag-blue';
  return 'tag tag-green';
}

function emptyFlightDraft(defaultDate = ''): FlightDraft {
  return {
    id: '',
    flightNo: '',
    airline: '',
    from: '',
    to: '',
    date: defaultDate || '',
    depTime: '09:00',
    arrTime: '14:00',
    status: 'scheduled',
    delayMin: '',
    terminal: '',
    gate: '',
    aircraftType: '',
    bookingRef: '',
    boardingPassMediaId: '',
    boardingPassNote: '',
  };
}

export default function AviationHubPanel({
  lang,
  trip,
  initialSubTab = 'flights',
  selectedAirportCode = '',
  selectedRadarAircraft = null,
  onClearSelectedRadarAircraft,
  showAirportsLayer = false,
  onToggleAirportsLayer,
  showAdsbRadar = false,
  onToggleAdsbRadar,
  adsbStatus = {},
  onRefreshAdsbRadar,
  showFlightArcs = true,
  onToggleFlightArcs,
  previewFlightArc = null,
  onSetPreviewFlightArc,
  onLocatePlace,
  onFitFlightArc,
  onUpdateTripFlights,
  onNotify,
}: AviationHubPanelProps) {
  const paneScrollRef = useRef<HTMLDivElement | null>(null);
  const bpFileRef = useRef<HTMLInputElement | null>(null);
  const [subTab, setSubTab] = useState<AviationSubTabId>(initialSubTab || 'flights');
  const [flightQuery, setFlightQuery] = useState<string>('');

  // Global airports & airlines lazy stores
  const [airportStore, setAirportStore] = useState<AirportStore | null>(null);
  const [airStore, setAirStore] = useState<AirlinesAircraftStore | null>(null);
  const [storeLoading, setStoreLoading] = useState<boolean>(true);

  // Live adsbdb route lookup state
  const [routeLookup, setRouteLookup] = useState<RouteLookupState>({
    loading: false,
    data: null,
    error: false,
  });

  // Live adsbdb aircraft / radar inspector state
  const [aircraftLookupQuery, setAircraftLookupQuery] = useState<string>('');
  const [liveAircraftInfo, setLiveAircraftInfo] = useState<LiveAircraftInfoState>({
    loading: false,
    data: null,
    route: null,
    error: false,
  });

  // Editable Trip Flights form & Boarding Pass Wallet modal state
  const [flightFormOpen, setFlightFormOpen] = useState<boolean>(false);
  const [flightDraft, setFlightDraft] = useState<FlightDraft>(() =>
    emptyFlightDraft(trip?.startDate),
  );
  const [bpUploadBusy, setBpUploadBusy] = useState<boolean>(false);
  const [activeBpFlightId, setActiveBpFlightId] = useState<string>('');

  // Airports search & selection
  const [airportSearch, setAirportSearch] = useState<string>('');
  const [selectedIata, setSelectedIata] = useState<string>(selectedAirportCode || '');

  // Live airport weather risk (Open-Meteo)
  const [weatherState, setWeatherState] = useState<AirportWeatherState>({
    loading: false,
    data: null,
    error: false,
  });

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
    loadAirlinesAndAircraft()
      .then((alStore) => {
        if (active) setAirStore(alStore);
      })
      .catch(() => {});
    loadGlobalAirports()
      .then((apStore) => {
        if (!active) return;
        setAirportStore(apStore);
        setStoreLoading(false);
      })
      .catch(() => {
        if (active) setStoreLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auto-enrich selected live ADS-B radar aircraft via adsbdb.com
  useEffect(() => {
    if (!selectedRadarAircraft) return undefined;
    const ctrl = new AbortController();
    let active = true;
    setSubTab('flights');
    paneScrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
    setLiveAircraftInfo({ loading: true, data: null, route: null, error: false });
    Promise.all([
      selectedRadarAircraft.icao24
        ? lookupAircraftByIcao24OrReg(selectedRadarAircraft.icao24, airStore, ctrl.signal)
        : Promise.resolve(null),
      selectedRadarAircraft.callsign
        ? lookupFlightRouteByCallsign(selectedRadarAircraft.callsign, ctrl.signal)
        : Promise.resolve(null),
    ])
      .then(([acInfo, routeInfo]) => {
        if (!active) return;
        setLiveAircraftInfo({
          loading: false,
          data: acInfo,
          route: routeInfo,
          error: !acInfo && !routeInfo,
        });
      })
      .catch(() => {
        if (active) setLiveAircraftInfo({ loading: false, data: null, route: null, error: true });
      });
    return () => {
      active = false;
      ctrl.abort();
    };
  }, [selectedRadarAircraft?.icao24, selectedRadarAircraft?.callsign, airStore]);

  const tripFlights = trip?.flights || [];

  // Derive trip-relevant airport codes (from trip.flights + nearest major hubs to trip region)
  const tripAirportCodes = useMemo<string[]>(() => {
    const found: string[] = [];
    const seen = new Set<string>();
    const pushCode = (code: string): void => {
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
      const nearest = findNearestAirports(city.lat, city.lng, airportStore, {
        limit: 3,
        preferMajor: true,
      });
      nearest.forEach((ap) => pushCode(ap.iata));
    }
    return found.slice(0, 6);
  }, [trip, tripFlights, airportStore]);

  useEffect(() => {
    if (!airportStore) return;
    if (selectedIata && getAirportByCode(selectedIata, airportStore)) return;
    const fallback = tripAirportCodes[0] || 'HKG';
    setSelectedIata(fallback);
  }, [airportStore, selectedIata, tripAirportCodes]);

  const selectedAirport = useMemo<AirportRecord | null>(
    () => getAirportByCode(selectedIata, airportStore),
    [selectedIata, airportStore],
  );

  const searchResults = useMemo<AirportRecord[]>(() => {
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

  const handleRefreshAirportWeather = (): void => {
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

  const aircraftEncyclopediaResults = useMemo(
    () => searchAircraftEncyclopedia(aircraftLookupQuery, airStore, 8),
    [aircraftLookupQuery, airStore],
  );

  const handleLookupLiveRoute = async (): Promise<void> => {
    if (!quickFlightInfo) return;
    setRouteLookup({ loading: true, data: null, error: false });
    const callsign = quickFlightInfo.icaoCallsign || quickFlightInfo.iataFlight;
    const res = await lookupFlightRouteByCallsign(callsign);
    if (res) {
      setRouteLookup({ loading: false, data: res, error: false });
      if (
        Number.isFinite(res.origin?.lat) &&
        Number.isFinite(res.destination?.lat) &&
        onSetPreviewFlightArc
      ) {
        const arc: FlightArcInput = {
          id: `preview_${res.callsign}`,
          label: `${res.callsignIata || res.callsign}: ${res.origin.iata} → ${res.destination.iata} (${res.distanceKm.toLocaleString()} km)`,
          fromLat: res.origin.lat,
          fromLng: res.origin.lng,
          toLat: res.destination.lat,
          toLng: res.destination.lng,
          color: '#7c3aed',
          isPreview: true,
        };
        onSetPreviewFlightArc(arc);
      }
    } else {
      setRouteLookup({ loading: false, data: null, error: true });
    }
  };

  const handleLookupLiveAircraft = async (): Promise<void> => {
    const q = aircraftLookupQuery.trim();
    if (q.length < 3) return;
    paneScrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
    setLiveAircraftInfo({ loading: true, data: null, route: null, error: false });
    const ac = await lookupAircraftByIcao24OrReg(q, airStore);
    setLiveAircraftInfo({ loading: false, data: ac, route: null, error: !ac });
  };

  const handleOpenNewFlight = (prefill: Partial<FlightDraft> | null = null): void => {
    setFlightDraft({
      ...emptyFlightDraft(trip?.startDate),
      ...(prefill || {}),
    });
    setFlightFormOpen(true);
  };

  const handleEditFlight = (fl: FlightRecord): void => {
    setFlightDraft({
      ...emptyFlightDraft(trip?.startDate),
      id: fl.id || '',
      flightNo: fl.flightNo || '',
      airline: fl.airline || '',
      from: strField(fl.from),
      to: strField(fl.to),
      date: fl.date || trip?.startDate || '',
      depTime: fl.depTime || '09:00',
      arrTime: fl.arrTime || '14:00',
      status: strField(fl.status) || 'scheduled',
      delayMin:
        typeof fl.delayMin === 'number' || typeof fl.delayMin === 'string'
          ? fl.delayMin
          : '',
      terminal: strField(fl.terminal),
      gate: strField(fl.gate),
      aircraftType: strField(fl.aircraftType),
      bookingRef: fl.bookingRef || '',
      boardingPassMediaId: fl.boardingPassMediaId || '',
      boardingPassNote: fl.boardingPassNote || '',
    });
    setFlightFormOpen(true);
  };

  const handleUploadDraftBoardingPass = async (file: File): Promise<void> => {
    if (!file) return;
    setBpUploadBusy(true);
    try {
      const dataUrl = await compressBoardingPassImage(file, 1400, 0.88);
      const mediaId = `bp_draft_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const ok = await saveMediaBlob({
        id: mediaId,
        tripId: trip?.id || '',
        kind: 'boarding_pass',
        dataUrl,
        mimeType: 'image/jpeg',
        name: file.name || 'boarding_pass.jpg',
      });
      if (ok) {
        setFlightDraft((p) => ({ ...p, boardingPassMediaId: mediaId }));
        onNotify?.(t(lang, 'aviation.bpSavedToast'));
      }
    } finally {
      setBpUploadBusy(false);
    }
  };

  const handleSaveFlightForm = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const cleanNo = String(flightDraft.flightNo || '').trim().toUpperCase();
    if (!cleanNo) return;
    const decoded = decodeFlightCode(cleanNo, airStore);
    const nextFlight: FlightRecord = {
      id: flightDraft.id || `fl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      flightNo: cleanNo,
      airline: String(flightDraft.airline || '').trim() || decoded?.airlineZh || decoded?.airlineName || '',
      from: String(flightDraft.from || '').trim().toUpperCase(),
      to: String(flightDraft.to || '').trim().toUpperCase(),
      date: String(flightDraft.date || '').trim(),
      depTime: String(flightDraft.depTime || '').trim(),
      arrTime: String(flightDraft.arrTime || '').trim(),
      status: flightDraft.status || 'scheduled',
      delayMin: flightDraft.status === 'delayed' ? Number(flightDraft.delayMin) || 0 : 0,
      terminal: String(flightDraft.terminal || '').trim().toUpperCase(),
      gate: String(flightDraft.gate || '').trim().toUpperCase(),
      aircraftType: String(flightDraft.aircraftType || '').trim().toUpperCase(),
      bookingRef: String(flightDraft.bookingRef || '').trim().toUpperCase(),
      boardingPassMediaId: String(flightDraft.boardingPassMediaId || '').trim(),
      boardingPassNote: String(flightDraft.boardingPassNote || '').trim(),
    };
    const exists = tripFlights.some((f) => f.id === nextFlight.id);
    const nextList = exists
      ? tripFlights.map((f) => (f.id === nextFlight.id ? nextFlight : f))
      : [...tripFlights, nextFlight];
    onUpdateTripFlights?.(nextList);
    setFlightFormOpen(false);
    onNotify?.(t(lang, 'aviation.flightSavedToast', { flightNo: nextFlight.flightNo }));
  };

  const handleDeleteFlight = (id: string, flightNo: string): void => {
    const doomed = tripFlights.find((f) => f.id === id);
    if (doomed?.boardingPassMediaId) {
      void deleteMediaBlob(doomed.boardingPassMediaId);
    }
    const nextList = tripFlights.filter((f) => f.id !== id);
    onUpdateTripFlights?.(nextList);
    onNotify?.(t(lang, 'aviation.flightDeletedToast', { flightNo }));
  };

  const quickChips = useMemo<string[]>(() => {
    const merged = [...tripAirportCodes, ...POPULAR_AIRPORT_CHIPS];
    return Array.from(new Set(merged));
  }, [tripAirportCodes]);

  const airportLinks = useMemo(
    () => buildAirportBoardLinks(selectedAirport),
    [selectedAirport],
  );

  const renderRiskBanner = (wx: AirportWeatherRiskData | null) => {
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
              <span key={r} className="tag" style={{ background: 'var(--bg-elevated)' }}>
                {t(lang, `aviation.wxReason.${r}`)}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={paneScrollRef} className="pane-scroll">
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
          {/* Live ADS-B Radar & Great-Circle Flight Arcs Bar */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Radio size={15} color={showAdsbRadar ? 'var(--live-green)' : 'var(--accent-text)'} />
                <strong style={{ fontSize: 13 }}>{t(lang, 'aviation.radarTitle')}</strong>
              </div>
              <div className="pill-row">
                {onToggleAdsbRadar && (
                  <button
                    type="button"
                    id="aviation-radar-toggle-btn"
                    className={`pill-btn ${showAdsbRadar ? 'active' : ''}`}
                    onClick={() => onToggleAdsbRadar(!showAdsbRadar)}
                  >
                    <Radio size={12} />
                    <span>{showAdsbRadar ? t(lang, 'aviation.radarOn') : t(lang, 'aviation.radarOff')}</span>
                  </button>
                )}
                {showAdsbRadar && onRefreshAdsbRadar && (
                  <button
                    type="button"
                    className="btn btn-xs"
                    disabled={adsbStatus?.loading}
                    onClick={onRefreshAdsbRadar}
                  >
                    <RefreshCw size={11} />
                  </button>
                )}
                {onToggleFlightArcs && (
                  <button
                    type="button"
                    id="aviation-arcs-toggle-btn"
                    className={`pill-btn ${showFlightArcs ? 'active' : ''}`}
                    onClick={() => onToggleFlightArcs(!showFlightArcs)}
                  >
                    <Route size={12} />
                    <span>{t(lang, 'aviation.greatCircleBtn')}</span>
                  </button>
                )}
              </div>
            </div>

            {showAdsbRadar ? (
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {adsbStatus?.loading ? (
                  <span>{t(lang, 'aviation.radarLoading')}</span>
                ) : adsbStatus?.rateLimited ? (
                  <span style={{ color: 'var(--warn-amber-text)', fontWeight: 700 }}>
                    {t(lang, 'aviation.radarRateLimited', { sec: adsbStatus.retryAfterSec || 60 })}
                  </span>
                ) : adsbStatus?.error ? (
                  <span style={{ color: 'var(--warn-amber-text)' }}>
                    {t(lang, 'aviation.radarError', { err: adsbStatus.error })}
                  </span>
                ) : (
                  <>
                    <span className="tag tag-green num">
                      {t(lang, 'aviation.radarCount', { n: adsbStatus?.count ?? 0 })}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>OpenSky Network · 30s</span>
                  </>
                )}
              </div>
            ) : (
              <p className="panel-subtitle" style={{ margin: 0 }}>
                {t(lang, 'aviation.radarHint')}
              </p>
            )}
          </div>

          {/* Selected Live ADS-B Aircraft / Registration Inspector */}
          {(selectedRadarAircraft || liveAircraftInfo.loading || liveAircraftInfo.data) && (
            <div
              id="aviation-live-aircraft-card"
              className="panel-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                background: 'var(--bg-selected)',
                borderColor: 'var(--info-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: 13, color: 'var(--accent-text)' }}>
                  ✈ {selectedRadarAircraft?.callsign || liveAircraftInfo.data?.registration || selectedRadarAircraft?.icao24 || t(lang, 'aviation.aircraftInspectorTitle')}
                </strong>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => {
                    onClearSelectedRadarAircraft?.();
                    setLiveAircraftInfo({ loading: false, data: null, route: null, error: false });
                  }}
                >
                  <X size={14} />
                </button>
              </div>

              {selectedRadarAircraft && (
                <div className="grid-4" style={{ gap: 6 }}>
                  <div className="stat-box" style={{ padding: '5px 7px' }}>
                    <div className="stat-label">{t(lang, 'aviation.adsbAlt')}</div>
                    <div className="stat-val num" style={{ fontSize: 12 }}>
                      {selectedRadarAircraft.altitudeFt.toLocaleString()} ft
                    </div>
                  </div>
                  <div className="stat-box" style={{ padding: '5px 7px' }}>
                    <div className="stat-label">{t(lang, 'aviation.adsbSpeed')}</div>
                    <div className="stat-val num" style={{ fontSize: 12 }}>
                      {selectedRadarAircraft.speedKmh} km/h
                    </div>
                  </div>
                  <div className="stat-box" style={{ padding: '5px 7px' }}>
                    <div className="stat-label">{t(lang, 'aviation.adsbHeading')}</div>
                    <div className="stat-val num" style={{ fontSize: 12 }}>
                      {selectedRadarAircraft.headingDeg}°
                    </div>
                  </div>
                  <div className="stat-box" style={{ padding: '5px 7px' }}>
                    <div className="stat-label">ICAO24</div>
                    <div className="stat-val num" style={{ fontSize: 12 }}>
                      {selectedRadarAircraft.icao24}
                    </div>
                  </div>
                </div>
              )}

              {liveAircraftInfo.loading ? (
                <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'common.loading')}</p>
              ) : liveAircraftInfo.data ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    {liveAircraftInfo.data.photoThumbUrl && (
                      <a
                        href={liveAircraftInfo.data.photoUrl || liveAircraftInfo.data.photoThumbUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ flexShrink: 0 }}
                      >
                        <img
                          src={liveAircraftInfo.data.photoThumbUrl}
                          alt={liveAircraftInfo.data.registration || liveAircraftInfo.data.type}
                          style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 7, border: '1px solid var(--border-med)' }}
                        />
                      </a>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                        {liveAircraftInfo.data.manufacturer} {liveAircraftInfo.data.type}
                      </div>
                      <div className="num" style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                        {liveAircraftInfo.data.registration ? `Reg ${liveAircraftInfo.data.registration}` : ''}
                        {liveAircraftInfo.data.icaoType ? ` · ${liveAircraftInfo.data.icaoType}` : ''}
                        {liveAircraftInfo.data.owner ? ` · ${liveAircraftInfo.data.owner}` : ''}
                      </div>
                      {liveAircraftInfo.data.specs?.seats && (
                        <div className="num" style={{ color: 'var(--accent-text)', fontSize: 11, marginTop: 2 }}>
                          {liveAircraftInfo.data.specs.seats} seats · {liveAircraftInfo.data.specs.layout} ·{' '}
                          {liveAircraftInfo.data.specs.rangeKm.toLocaleString()} km
                        </div>
                      )}
                    </div>
                  </div>
                  {liveAircraftInfo.route && (
                    <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                      <span className="tag tag-green num">
                        {liveAircraftInfo.route.origin.iata} → {liveAircraftInfo.route.destination.iata} (
                        {liveAircraftInfo.route.distanceKm.toLocaleString()} km)
                      </span>
                      {onSetPreviewFlightArc && (
                        <button
                          type="button"
                          className="btn btn-xs btn-primary"
                          onClick={() => {
                            const r = liveAircraftInfo.route;
                            if (!r) return;
                            const arc: FlightArcInput = {
                              id: `radar_${r.callsign}`,
                              label: `${r.callsign}: ${r.origin.iata} → ${r.destination.iata}`,
                              fromLat: r.origin.lat,
                              fromLng: r.origin.lng,
                              toLat: r.destination.lat,
                              toLng: r.destination.lng,
                              color: '#7c3aed',
                              isPreview: true,
                            };
                            onSetPreviewFlightArc(arc);
                            onFitFlightArc?.(arc);
                          }}
                        >
                          <Route size={11} />
                          <span>{t(lang, 'aviation.plotArcBtn')}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : liveAircraftInfo.error ? (
                <p className="panel-subtitle" style={{ margin: 0 }}>{t(lang, 'aviation.adsbNoMatch')}</p>
              ) : null}
            </div>
          )}

          {/* Quick Flight Number Status & Live Route Lookup */}
          <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Search size={15} color="var(--accent-text)" />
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
                onChange={(e) => {
                  setFlightQuery(e.target.value);
                  setRouteLookup({ loading: false, data: null, error: false });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickFlightInfo) {
                    e.preventDefault();
                    void handleLookupLiveRoute();
                  }
                }}
                placeholder="CX504 / NH860 / JL26 / BA28 / SQ891"
              />
              {quickFlightInfo && (
                <button
                  type="button"
                  id="aviation-lookup-route-btn"
                  className="btn btn-sm btn-primary"
                  style={{ flexShrink: 0 }}
                  disabled={routeLookup.loading}
                  onClick={() => void handleLookupLiveRoute()}
                >
                  <Route size={12} />
                  <span>{routeLookup.loading ? '…' : t(lang, 'aviation.lookupRouteBtn')}</span>
                </button>
              )}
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
                  background: 'var(--bg-selected)',
                  border: '1px solid var(--info-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {quickFlightInfo.iataFlight}
                    {quickFlightInfo.airlineName && (
                      <span style={{ fontWeight: 600, color: 'var(--accent-text)', marginLeft: 6 }}>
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

                {/* Live adsbdb.com Route Result */}
                {routeLookup.data && (() => {
                  const routeData = routeLookup.data;
                  return (
                    <div
                      id="aviation-route-result"
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--info-border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        fontSize: 12,
                      }}
                    >
                      <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                        {iso2ToFlag(routeData.origin.country)} {routeData.origin.iata} ({routeData.origin.city}) →{' '}
                        {iso2ToFlag(routeData.destination.country)} {routeData.destination.iata} ({routeData.destination.city})
                      </div>
                      <div className="num" style={{ color: 'var(--text-secondary)' }}>
                        {routeData.distanceKm.toLocaleString()} km · ~{formatDurationHm(routeData.estDurationMin)} · {routeData.source}
                      </div>
                      <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                        {previewFlightArc && onFitFlightArc && (
                          <button
                            type="button"
                            className="btn btn-xs btn-primary"
                            onClick={() => onFitFlightArc(previewFlightArc)}
                          >
                            <MapPin size={11} />
                            <span>{t(lang, 'aviation.fitArcBtn')}</span>
                          </button>
                        )}
                        {onUpdateTripFlights && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() =>
                              handleOpenNewFlight({
                                flightNo: quickFlightInfo.iataFlight,
                                airline:
                                  (lang === 'zh-HK' || lang === 'zh-CN'
                                    ? quickFlightInfo.airlineZh
                                    : quickFlightInfo.airlineName) || routeData.airline?.name || '',
                                from: routeData.origin.iata,
                                to: routeData.destination.iata,
                              })
                            }
                          >
                            <Plus size={11} />
                            <span>{t(lang, 'aviation.addToTripFlightBtn')}</span>
                          </button>
                        )}
                        {routeData.origin.iata && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => {
                              setSelectedIata(routeData.origin.iata);
                              setSubTab('airports');
                            }}
                          >
                            <TowerControl size={11} />
                            <span>{routeData.origin.iata}</span>
                          </button>
                        )}
                        {routeData.destination.iata && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() => {
                              setSelectedIata(routeData.destination.iata);
                              setSubTab('airports');
                            }}
                          >
                            <TowerControl size={11} />
                            <span>{routeData.destination.iata}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {routeLookup.error && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {t(lang, 'aviation.routeNotFoundHint')}
                  </div>
                )}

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

          {/* Active Trip Flights (Editable Status / Delay / Gate / Aircraft Type) */}
          <div id="aviation-trip-flights-card" className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <strong style={{ fontSize: 13 }}>{t(lang, 'aviation.tripFlightsTitle')}</strong>
                <span className="tag tag-blue num">{tripFlights.length}</span>
              </div>
              {onUpdateTripFlights && (
                <button
                  type="button"
                  id="aviation-add-flight-btn"
                  className="btn btn-xs btn-primary"
                  onClick={() => (flightFormOpen ? setFlightFormOpen(false) : handleOpenNewFlight())}
                >
                  {flightFormOpen ? <X size={12} /> : <Plus size={12} />}
                  <span>{flightFormOpen ? t(lang, 'common.cancel') : t(lang, 'aviation.addFlightBtn')}</span>
                </button>
              )}
            </div>

            {flightFormOpen && (
              <form
                id="aviation-flight-form"
                onSubmit={handleSaveFlightForm}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '10px',
                  borderRadius: 9,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-med)',
                }}
              >
                <div className="grid-2" style={{ gap: 7 }}>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldFlightNo')} *</label>
                    <input
                      id="flight-form-no"
                      type="text"
                      required
                      className="input num"
                      value={flightDraft.flightNo}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, flightNo: e.target.value }))}
                      placeholder="CX504"
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldAirline')}</label>
                    <input
                      type="text"
                      className="input"
                      value={flightDraft.airline}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, airline: e.target.value }))}
                      placeholder="Cathay Pacific"
                    />
                  </div>
                </div>

                <div className="grid-3" style={{ gap: 7 }}>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldFrom')} (IATA)</label>
                    <input
                      id="flight-form-from"
                      type="text"
                      className="input num"
                      value={flightDraft.from}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, from: e.target.value }))}
                      placeholder="HKG"
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldTo')} (IATA)</label>
                    <input
                      id="flight-form-to"
                      type="text"
                      className="input num"
                      value={flightDraft.to}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, to: e.target.value }))}
                      placeholder="NRT"
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldDate')}</label>
                    <input
                      type="date"
                      className="input num"
                      value={flightDraft.date}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, date: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="grid-3" style={{ gap: 7 }}>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldDepTime')}</label>
                    <input
                      type="time"
                      className="input num"
                      value={flightDraft.depTime}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, depTime: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldArrTime')}</label>
                    <input
                      type="time"
                      className="input num"
                      value={flightDraft.arrTime}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, arrTime: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldStatus')}</label>
                    <select
                      id="flight-form-status"
                      className="select"
                      value={flightDraft.status}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, status: e.target.value }))}
                    >
                      {FLIGHT_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {t(lang, `aviation.status.${st}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid-4" style={{ gap: 7 }}>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldTerminal')}</label>
                    <input
                      id="flight-form-terminal"
                      type="text"
                      className="input num"
                      value={flightDraft.terminal}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, terminal: e.target.value }))}
                      placeholder="T1"
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldGate')}</label>
                    <input
                      id="flight-form-gate"
                      type="text"
                      className="input num"
                      value={flightDraft.gate}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, gate: e.target.value }))}
                      placeholder="62"
                    />
                  </div>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldAircraft')}</label>
                    <input
                      id="flight-form-aircraft"
                      type="text"
                      className="input num"
                      value={flightDraft.aircraftType}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, aircraftType: e.target.value }))}
                      placeholder="A359"
                    />
                  </div>
                  <div>
                    <label className="form-label">
                      {flightDraft.status === 'delayed'
                        ? t(lang, 'aviation.fieldDelayMin')
                        : t(lang, 'aviation.fieldBookingRef')}
                    </label>
                    {flightDraft.status === 'delayed' ? (
                      <input
                        id="flight-form-delay"
                        type="number"
                        min={0}
                        className="input num"
                        value={flightDraft.delayMin}
                        onChange={(e) => setFlightDraft((p) => ({ ...p, delayMin: e.target.value }))}
                        placeholder="35"
                      />
                    ) : (
                      <input
                        type="text"
                        className="input num"
                        value={flightDraft.bookingRef}
                        onChange={(e) => setFlightDraft((p) => ({ ...p, bookingRef: e.target.value }))}
                        placeholder="PNR"
                      />
                    )}
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 7, alignItems: 'end' }}>
                  <div>
                    <label className="form-label">{t(lang, 'aviation.fieldSeat')}</label>
                    <input
                      id="flight-form-seat"
                      type="text"
                      className="input num"
                      value={flightDraft.boardingPassNote}
                      onChange={(e) => setFlightDraft((p) => ({ ...p, boardingPassNote: e.target.value }))}
                      placeholder="32A · Group 2"
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      id="flight-form-bp-upload-btn"
                      className="btn btn-xs"
                      disabled={bpUploadBusy}
                      style={
                        flightDraft.boardingPassMediaId
                          ? {
                              borderColor: 'var(--live-green-border)',
                              color: 'var(--live-green-text)',
                              background: 'var(--live-green-bg)',
                              fontWeight: 700,
                            }
                          : undefined
                      }
                      onClick={() => bpFileRef.current?.click()}
                    >
                      <Upload size={11} />
                      <span>
                        {bpUploadBusy
                          ? t(lang, 'common.loading')
                          : flightDraft.boardingPassMediaId
                            ? t(lang, 'aviation.bpAttachedBadge')
                            : t(lang, 'aviation.bpUploadBtn')}
                      </span>
                    </button>
                    {flightDraft.boardingPassMediaId && (
                      <button
                        type="button"
                        className="btn btn-xs"
                        style={{ color: 'var(--danger-red)' }}
                        onClick={() => {
                          void deleteMediaBlob(flightDraft.boardingPassMediaId);
                          setFlightDraft((p) => ({ ...p, boardingPassMediaId: '' }));
                        }}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                    <input
                      ref={bpFileRef}
                      id="flight-form-bp-file-input"
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadDraftBoardingPass(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                  <button type="submit" id="flight-form-save-btn" className="btn btn-xs btn-primary">
                    {t(lang, 'common.save')}
                  </button>
                </div>
              </form>
            )}

            {tripFlights.length === 0 ? (
              <p className="panel-subtitle" style={{ margin: 0 }}>
                {t(lang, 'aviation.noTripFlights')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {tripFlights.map((fl) => {
                  const flFlightNo = fl.flightNo || '';
                  const flFrom = strField(fl.from);
                  const flTo = strField(fl.to);
                  const flTerminal = strField(fl.terminal);
                  const flGate = strField(fl.gate);
                  const flAircraftType = strField(fl.aircraftType);
                  const decoded = decodeFlightCode(flFlightNo, airStore);
                  const fromIata = extractAirportIataFromString(flFrom);
                  const toIata = extractAirportIataFromString(flTo);
                  const fromAp = fromIata ? getAirportByCode(fromIata, airportStore) : null;
                  const toAp = toIata ? getAirportByCode(toIata, airportStore) : null;
                  const distKm =
                    fromAp && toAp ? Math.round(haversineKm([fromAp.lat, fromAp.lng], [toAp.lat, toAp.lng])) : 0;
                  const statusKey = strField(fl.status) || 'scheduled';
                  const statusLabel =
                    statusKey === 'delayed' && Number(fl.delayMin) > 0
                      ? `${t(lang, 'aviation.status.delayed')} +${Number(fl.delayMin)}m`
                      : t(lang, `aviation.status.${statusKey}`) !== `aviation.status.${statusKey}`
                        ? t(lang, `aviation.status.${statusKey}`)
                        : statusKey;
                  const acSpec = flAircraftType ? airStore?.aircraft?.[flAircraftType.toUpperCase()] : null;

                  return (
                    <div
                      key={fl.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        padding: '9px 10px',
                        borderRadius: 8,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-light)',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ fontWeight: 800, color: 'var(--accent-text)' }}>
                          <Plane size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                          {flFlightNo}{' '}
                          {fl.airline || decoded?.airlineZh || decoded?.airlineName
                            ? `· ${fl.airline || (lang === 'zh-HK' || lang === 'zh-CN' ? decoded?.airlineZh || decoded?.airlineName : decoded?.airlineName)}`
                            : ''}
                        </div>
                        <div className="pill-row">
                          {decoded?.icaoCallsign && decoded.icaoCallsign !== decoded.iataFlight && (
                            <span className="tag num">{decoded.icaoCallsign}</span>
                          )}
                          <span className={getStatusTagClass(statusKey)}>{statusLabel}</span>
                        </div>
                      </div>
                      <div className="num" style={{ color: 'var(--text-secondary)' }}>
                        {flFrom} → {flTo} · {fl.date} {fl.depTime}
                        {fl.arrTime ? `–${fl.arrTime}` : ''}
                        {distKm > 0 ? ` · ${distKm.toLocaleString()} km (~${formatDurationHm(estimateFlightDurationMin(distKm))})` : ''}
                      </div>
                      {(flTerminal || flGate || fl.boardingPassNote || flAircraftType || fl.bookingRef) && (
                        <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                          {flTerminal && <span className="tag num">T{flTerminal.replace(/^T/i, '')}</span>}
                          {flGate && <span className="tag num">Gate {flGate}</span>}
                          {fl.boardingPassNote && <span className="tag tag-green num">{fl.boardingPassNote}</span>}
                          {flAircraftType && (
                            <span className="tag tag-blue num">
                              {flAircraftType}
                              {acSpec?.name ? ` (${acSpec.name})` : ''}
                            </span>
                          )}
                          {fl.bookingRef && <span className="tag num">Ref {fl.bookingRef}</span>}
                        </div>
                      )}
                      <div className="pill-row" style={{ flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          id={`flight-bp-btn-${fl.id}`}
                          className="btn btn-xs flight-bp-btn"
                          style={
                            fl.boardingPassMediaId
                              ? {
                                  borderColor: 'var(--live-green-border)',
                                  color: 'var(--live-green-text)',
                                  background: 'var(--live-green-bg)',
                                  fontWeight: 700,
                                }
                              : undefined
                          }
                          onClick={() => setActiveBpFlightId(fl.id)}
                        >
                          <Ticket size={11} />
                          <span>
                            {fl.boardingPassMediaId
                              ? t(lang, 'aviation.boardingPassBtn')
                              : t(lang, 'aviation.addBoardingPassShort')}
                          </span>
                        </button>
                        {decoded && (
                          <>
                            <a href={decoded.fr24Url} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                              <span>FR24</span>
                              <ExternalLink size={11} />
                            </a>
                            <a href={decoded.faUrl} target="_blank" rel="noopener noreferrer" className="btn btn-xs">
                              <span>FlightAware</span>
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
                        {fromAp && toAp && onFitFlightArc && (
                          <button
                            type="button"
                            className="btn btn-xs"
                            onClick={() =>
                              onFitFlightArc({
                                fromLat: fromAp.lat,
                                fromLng: fromAp.lng,
                                toLat: toAp.lat,
                                toLng: toAp.lng,
                              })
                            }
                          >
                            <Route size={11} />
                            <span>{t(lang, 'aviation.fitArcBtn')}</span>
                          </button>
                        )}
                        {onUpdateTripFlights && (
                          <>
                            <button type="button" className="btn btn-xs" onClick={() => handleEditFlight(fl)}>
                              <Edit3 size={11} />
                              <span>{t(lang, 'common.edit')}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs"
                              style={{ color: 'var(--danger-red)' }}
                              onClick={() => handleDeleteFlight(fl.id, flFlightNo)}
                            >
                              <Trash2 size={11} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Offline Commercial Aircraft Encyclopedia + Live Tail Reg / Mode-S Lookup */}
          <div id="aviation-aircraft-card" className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <BookOpen size={15} color="var(--accent-text)" />
                <strong style={{ fontSize: 13 }}>{t(lang, 'aviation.aircraftTitle')}</strong>
              </div>
              <span className="tag num">{Object.keys(airStore?.aircraft || {}).length || 232}</span>
            </div>
            <p className="panel-subtitle" style={{ margin: 0 }}>
              {t(lang, 'aviation.aircraftHint')}
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                id="aviation-aircraft-input"
                type="text"
                className="input"
                value={aircraftLookupQuery}
                onChange={(e) => setAircraftLookupQuery(e.target.value)}
                placeholder={t(lang, 'aviation.aircraftPlaceholder')}
              />
              {aircraftLookupQuery.trim().length >= 4 && (
                <button
                  type="button"
                  id="aviation-aircraft-live-btn"
                  className="btn btn-sm"
                  style={{ flexShrink: 0 }}
                  onClick={() => void handleLookupLiveAircraft()}
                >
                  <span>adsbdb</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {aircraftEncyclopediaResults.map((ac) => (
                <div
                  key={ac.icao}
                  style={{
                    padding: '7px 9px',
                    borderRadius: 8,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-light)',
                    fontSize: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>
                      <span className="tag tag-blue num" style={{ marginRight: 6 }}>{ac.icao}</span>
                      {ac.name}
                    </strong>
                    {ac.body && (
                      <span className="tag">{t(lang, `aviation.body.${ac.body}`)}</span>
                    )}
                  </div>
                  {ac.seats && (
                    <div className="num" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {t(lang, 'aviation.aircraftSpecsLine', {
                        seats: ac.seats,
                        layout: ac.layout,
                        cruise: ac.cruiseKmh,
                        range: ac.rangeKm.toLocaleString(),
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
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
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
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
                  <div style={{ padding: 8, fontSize: 12, color: 'var(--text-muted)' }}>{t(lang, 'common.loading')}</div>
                ) : searchResults.length === 0 ? (
                  <div style={{ padding: 8, fontSize: 12, color: 'var(--text-muted)' }}>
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
                        {ap.icao && <span className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ap.icao}</span>}
                        <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ap.name}
                        </span>
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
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
                    style={
                      isTripHub && selectedAirport?.iata !== code
                        ? { borderColor: 'var(--info-border)', color: 'var(--accent-text)' }
                        : undefined
                    }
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
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0, flex: '1 1 200px' }}>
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
                <div className="pill-row" style={{ flexShrink: 0 }}>
                  {onLocatePlace && (
                    <button
                      type="button"
                      id="aviation-airport-locate-btn"
                      className="btn btn-xs btn-primary"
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
                  {onLocatePlace && onToggleAdsbRadar && (
                    <button
                      type="button"
                      id="aviation-airport-radar-btn"
                      className="btn btn-xs"
                      onClick={() => {
                        onToggleAirportsLayer?.(true);
                        onToggleAdsbRadar(true);
                        onLocatePlace({ lat: selectedAirport.lat, lng: selectedAirport.lng, zoom: 9.2 });
                      }}
                    >
                      <Radio size={12} />
                      <span>{t(lang, 'aviation.airspaceRadarBtn')}</span>
                    </button>
                  )}
                </div>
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
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-light)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Wind size={14} color="var(--accent-text)" />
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
                    <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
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
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--text-secondary)' }}>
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
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    {t(lang, 'aviation.datasetAttribution', { date: airportStore?.generatedAt || '2026-12-30' })}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </>
      )}

      <BoardingPassModal
        lang={lang}
        isOpen={Boolean(activeBpFlightId)}
        flight={tripFlights.find((f) => f.id === activeBpFlightId) || null}
        tripId={trip?.id || ''}
        onClose={() => setActiveBpFlightId('')}
        onUpdateFlight={
          onUpdateTripFlights
            ? (updatedFl: FlightRecord) => {
                const nextList = tripFlights.map((f) => (f.id === updatedFl.id ? updatedFl : f));
                onUpdateTripFlights(nextList);
              }
            : null
        }
        onNotify={onNotify}
      />
    </div>
  );
}
