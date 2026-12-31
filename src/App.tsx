import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { registerSW } from 'virtual:pwa-register';
import ErrorBoundary from './components/ErrorBoundary';
import ItineraryPanel from './components/ItineraryPanel';
import KpiStrip from './components/KpiStrip';
import MobileBottomNav from './components/MobileBottomNav';
import PanelSkeleton from './components/PanelSkeleton';
import TopBar from './components/TopBar';
import type {
  MapAdsbStatusPayload,
  MapDetailPayload,
  MapFocusTarget,
  RailHighlightPayload,
} from './components/map/mapTypes';
import { AppContext, type AppContextValue } from './context/AppContext';
import { useLiveFxWeather } from './hooks/useLiveFxWeather';
import { useLocaleReady } from './hooks/useLocaleReady';
import { useRealRoutes } from './hooks/useRealRoutes';
import { useTripActions } from './hooks/useTripActions';
import type { LiveAdsbAircraft } from './services/aviationApi';
import type { GitHubPullResult } from './services/githubSyncApi';
import type {
  ActiveTabId,
  AppState,
  AviationSubTabId,
  GuideSubTabId,
  MobileViewMode,
  NationwideRailToggles,
  Stop,
  Trip,
} from './types/travel';
import { deleteMediaBlob, deleteTripMediaBlobs } from './utils/db';
import { computeExpenseSummary } from './utils/expenses';
import { t } from './utils/i18n';
import type { FlightArcInput } from './utils/mapStyleBuilder';
import { computePassportStats, type AnyStamp } from './utils/passportEngine';
import type { SharedTripPayload } from './utils/shareLink';
import {
  exportStateAsJson,
  hydrateAppStateFromIdb,
  loadAppState,
  mergeGourmetLists,
  saveAppState,
} from './utils/storage';
import { getDefaultCurrencyForCountry } from './utils/tripImporter';

// Code-split all secondary panels, map canvas, and modals out of the initial cold-start bundle
const JapanMapCanvas = lazy(() => import('./components/JapanMapCanvas'));
const AviationHubPanel = lazy(() => import('./components/AviationHubPanel'));
const DestinationGuidePanel = lazy(() => import('./components/DestinationGuidePanel'));
const ExpensesPanel = lazy(() => import('./components/ExpensesPanel'));
const GourmetPanel = lazy(() => import('./components/GourmetPanel'));
const JapanRailPanel = lazy(() => import('./components/JapanRailPanel'));
const PackingPanel = lazy(() => import('./components/PackingPanel'));
const SummaryPanel = lazy(() => import('./components/SummaryPanel'));
const ToolsPanel = lazy(() => import('./components/ToolsPanel'));
const TravelPassportPanel = lazy(() => import('./components/TravelPassportPanel'));

const ChangelogModal = lazy(() => import('./components/ChangelogModal'));
const DetailDrawer = lazy(() => import('./components/DetailDrawer'));
const GeoImportModal = lazy(() => import('./components/GeoImportModal'));
const PhotoTripDiscoveryModal = lazy(() => import('./components/PhotoTripDiscoveryModal'));
const PrivateSyncModal = lazy(() => import('./components/PrivateSyncModal'));
const StopEditorModal = lazy(() => import('./components/StopEditorModal'));
const TripFormModal = lazy(() => import('./components/TripFormModal'));
const TripVersionDrawer = lazy(() => import('./components/TripVersionDrawer'));

interface PrefillExpenseDraft {
  desc: string;
  amount: number;
  currency: string;
  day: number;
}

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<ActiveTabId>('itinerary');
  const [guideSubTab, setGuideSubTab] = useState<GuideSubTabId>('emergency');
  const [aviationSubTab, setAviationSubTab] = useState<AviationSubTabId>('flights');
  const [selectedAirportCode, setSelectedAirportCode] = useState('');
  const [showGlobalAirports, setShowGlobalAirports] = useState(false);
  const [showAdsbRadar, setShowAdsbRadar] = useState(false);
  const [adsbRefreshNonce, setAdsbRefreshNonce] = useState(0);
  const [adsbStatus, setAdsbStatus] = useState<MapAdsbStatusPayload>({
    loading: false,
    count: 0,
    rateLimited: false,
    error: '',
  });
  const [selectedRadarAircraft, setSelectedRadarAircraft] = useState<LiveAdsbAircraft | null>(null);
  const [showFlightArcs, setShowFlightArcs] = useState(true);
  const [previewFlightArc, setPreviewFlightArc] = useState<FlightArcInput | null>(null);
  const [globeMode, setGlobeMode] = useState(false);
  const [showVisitedCountries, setShowVisitedCountries] = useState(false);
  const [replayActive, setReplayActive] = useState(false);
  const [mobileView, setMobileView] = useState<MobileViewMode>('panel');
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [activeDayIndex, setActiveDayIndex] = useState(-1);
  const [selectedStopId, setSelectedStopId] = useState('');
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);
  const [nationwideRailToggles, setNationwideRailToggles] = useState<NationwideRailToggles>({
    shinkansen: false,
    jr: false,
    metro: false,
    private: false,
    other: false,
  });
  const [selectedRailHighlight, setSelectedRailHighlight] = useState<RailHighlightPayload | null>(
    null,
  );
  const [pwaNeedRefresh, setPwaNeedRefresh] = useState(false);

  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const userEditedRef = useRef(false);
  const skipNextSaveRef = useRef(true);

  const [detailPayload, setDetailPayload] = useState<MapDetailPayload | null>(null);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [photoDiscoveryOpen, setPhotoDiscoveryOpen] = useState(false);
  const [geoImportOpen, setGeoImportOpen] = useState(false);
  const [sharedTripPreview, setSharedTripPreview] = useState<SharedTripPayload | null>(null);
  const [tripModal, setTripModal] = useState<{ open: boolean; mode: 'new' | 'edit' }>({
    open: false,
    mode: 'new',
  });
  const [stopModal, setStopModal] = useState<{
    open: boolean;
    dayIndex: number;
    stop: Stop | null;
  }>({
    open: false,
    dayIndex: 0,
    stop: null,
  });
  const [pickMode, setPickMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [prefillExpense, setPrefillExpense] = useState<PrefillExpenseDraft | null>(null);
  const [toast, setToast] = useState('');

  const lang = appState.lang || 'zh-HK';
  // Subscribe to dynamic locale loads & inject only the active language's CJK font
  useLocaleReady(lang);

  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    userEditedRef.current = true;
    saveAppState(appState);
  }, [appState]);

  // Hydrate newer state from IndexedDB & decode #share= trip links
  useEffect(() => {
    let active = true;
    void hydrateAppStateFromIdb().then((newerState) => {
      if (active && newerState && !userEditedRef.current) {
        skipNextSaveRef.current = true;
        setAppState(newerState);
      }
    });
    const checkShareHash = (): void => {
      if (typeof window === 'undefined' || !window.location.hash.startsWith('#share=')) return;
      const currentHash = window.location.hash;
      import('./utils/shareLink')
        .then(({ decodeTripFromShareHash }) => decodeTripFromShareHash(currentHash))
        .then((decoded) => {
          if (active && decoded) {
            setSharedTripPreview(decoded);
          } else if (active) {
            window.history.replaceState(
              null,
              '',
              `${window.location.pathname}${window.location.search}`,
            );
          }
        })
        .catch(() => {});
    };
    checkShareHash();
    window.addEventListener('hashchange', checkShareHash);
    return () => {
      active = false;
      window.removeEventListener('hashchange', checkShareHash);
    };
  }, []);

  // Register Workbox Service Worker via vite-plugin-pwa (prompt mode)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.protocol.startsWith('http')) {
      return;
    }
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setPwaNeedRefresh(true);
      },
    });
    updateSwRef.current = updateSW;
  }, []);

  const activeTrip = useMemo(
    () => appState.trips.find((tr) => tr.id === appState.activeTripId) || appState.trips[0],
    [appState.trips, appState.activeTripId],
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3000);
  }, []);

  const updateActiveTrip = useCallback((updater: (tr: Trip) => Trip) => {
    setAppState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) => (tr.id === prev.activeTripId ? updater(tr) : tr)),
    }));
  }, []);

  const { fxState, weather, effectiveRates, refreshFx } = useLiveFxWeather(
    activeTrip,
    appState.customJpyPerHkd,
  );

  const {
    realRoutesByLegKey,
    routingDayIdx,
    setVisibleMapDayIndices,
    handleFetchDayRealRoutes,
  } = useRealRoutes(activeTrip, activeDayIndex, lang, notify);

  const expenseSummary = useMemo(
    () =>
      computeExpenseSummary(
        activeTrip?.expenses || [],
        activeTrip?.members || [],
        effectiveRates,
      ),
    [activeTrip, effectiveRates],
  );

  const allGourmet = useMemo(() => appState.customGourmet || [], [appState.customGourmet]);
  const validGourmetIdSet = useMemo(() => new Set(allGourmet.map((g) => g.id)), [allGourmet]);
  const validSavedGourmetIds = useMemo(
    () => (appState.savedGourmetIds || []).filter((id) => validGourmetIdSet.has(id)),
    [appState.savedGourmetIds, validGourmetIdSet],
  );
  const validVisitedGourmetIds = useMemo(
    () => (appState.visitedGourmetIds || []).filter((id) => validGourmetIdSet.has(id)),
    [appState.visitedGourmetIds, validGourmetIdSet],
  );

  const passportStats = useMemo(
    () => computePassportStats(appState.trips || [], appState.userProfile || {}),
    [appState.trips, appState.userProfile],
  );

  const activeTripStampedStopIds = useMemo<string[]>(
    () =>
      (activeTrip?.stamps || [])
        .map((st) => {
          const id = (st as AnyStamp).sourceStopId ?? st.stopId;
          return typeof id === 'string' ? id : '';
        })
        .filter((id): id is string => id.length > 0),
    [activeTrip?.stamps],
  );

  const closeTripModal = useCallback(() => setTripModal({ open: false, mode: 'new' }), []);
  const closeStopModal = useCallback(
    () => setStopModal({ open: false, dayIndex: 0, stop: null }),
    [],
  );
  const closeSyncModal = useCallback(() => setSyncOpen(false), []);
  const clearPickedCoords = useCallback(() => setPickedCoords(null), []);

  const {
    handleSaveTripForm,
    mergeImportedTrips,
    handleImportGeoData,
    handleRemoveImportedTrack,
    handleClearImportedTracks,
    handleDuplicateTrip,
    handleDeleteTrip,
    handleImportJsonFile,
    handleImportMultipleFiles,
    handleSaveStop,
    handleMoveStop,
    handleMoveStopByDrag,
    handleUpdateCustomGourmet,
    handleDeleteCustomGourmet,
    handleDeleteStop,
    handleAddGourmetToDay,
    handleCreateSnapshot,
    handleRestoreSnapshot,
    handleSaveStamp,
    handleBatchAddStamps,
    handleDeleteStamp,
    handleStampStopFromItinerary,
    handleMergePhotoTripsIntoActive,
    handleCreateDiscoveredTrips,
    handlePruneOrphanMedia,
  } = useTripActions({
    appState,
    setAppState,
    activeTrip,
    lang,
    notify,
    updateActiveTrip,
    tripModalMode: tripModal.mode,
    closeTripModal,
    closeStopModal,
    closeSyncModal,
    setActiveDayIndex,
    setActiveTab,
    setMobileView,
    setSelectedStopId,
    setFocusTarget,
    clearPickedCoords,
  });

  const contextValue = useMemo<AppContextValue>(
    () => ({
      appState,
      setAppState,
      activeTrip,
      lang,
      activeTab,
      setActiveTab,
      mobileView,
      setMobileView,
      fxState,
      effectiveRates,
      expenseSummary,
      weather,
      notify,
      updateActiveTrip,
    }),
    [
      appState,
      activeTrip,
      lang,
      activeTab,
      mobileView,
      fxState,
      effectiveRates,
      expenseSummary,
      weather,
      notify,
      updateActiveTrip,
    ],
  );

  const handleApplyPullResult = useCallback(
    (res: GitHubPullResult) => {
      if (res.mode === 'full_state' && res.state) {
        const pulledState = res.state;
        setAppState((prev) => ({
          ...prev,
          ...pulledState,
          customGourmet: mergeGourmetLists(
            mergeGourmetLists(res.customGourmet || [], pulledState.customGourmet || []),
            prev.customGourmet || [],
          ),
          savedGourmetIds: Array.from(
            new Set([
              ...(res.savedGourmetIds || []),
              ...(pulledState.savedGourmetIds || []),
              ...(prev.savedGourmetIds || []),
            ]),
          ),
          visitedGourmetIds: Array.from(
            new Set([
              ...(res.visitedGourmetIds || []),
              ...(pulledState.visitedGourmetIds || []),
              ...(prev.visitedGourmetIds || []),
            ]),
          ),
        }));
        setActiveDayIndex(-1);
      } else if (res.mode === 'merge_trips') {
        mergeImportedTrips(res.trips);
        if (Array.isArray(res.customGourmet) && res.customGourmet.length > 0) {
          setAppState((prev) => ({
            ...prev,
            customGourmet: mergeGourmetLists(res.customGourmet, prev.customGourmet || []),
            savedGourmetIds: Array.from(
              new Set([...(res.savedGourmetIds || []), ...(prev.savedGourmetIds || [])]),
            ),
            visitedGourmetIds: Array.from(
              new Set([...(res.visitedGourmetIds || []), ...(prev.visitedGourmetIds || [])]),
            ),
          }));
        }
      }
      setSyncOpen(false);
    },
    [mergeImportedTrips],
  );

  return (
    <ErrorBoundary>
      <AppContext.Provider value={contextValue}>
        <div className="app-shell">
          <TopBar
            lang={lang}
            onChangeLang={(nextLang) => setAppState((p) => ({ ...p, lang: nextLang }))}
            trips={appState.trips}
            activeTrip={activeTrip}
            onSelectTrip={(id) => {
              setAppState((p) => ({ ...p, activeTripId: id }));
              setActiveDayIndex(-1);
            }}
            onNewTrip={() => setTripModal({ open: true, mode: 'new' })}
            onEditTrip={() => setTripModal({ open: true, mode: 'edit' })}
            onDuplicateTrip={handleDuplicateTrip}
            onDeleteTrip={handleDeleteTrip}
            onExportJson={() => exportStateAsJson(appState)}
            onImportJsonFile={handleImportJsonFile}
            onOpenSync={() => setSyncOpen(true)}
            activeTab={activeTab}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              setMobileView('panel');
            }}
            panelExpanded={panelExpanded}
            onToggleExpand={() => setPanelExpanded((v) => !v)}
            onOpenSnapshots={() => setSnapshotsOpen(true)}
            onOpenChangelog={() => setChangelogOpen(true)}
          />

          <KpiStrip
            lang={lang}
            trip={activeTrip}
            expenseSummary={expenseSummary}
            effectiveRates={effectiveRates}
            weather={weather}
            savedCount={validSavedGourmetIds.length}
            visitedCount={validVisitedGourmetIds.length}
          />

          <main className="workspace-split">
            <section
              className={`planning-pane ${panelExpanded ? 'expanded' : ''} ${mobileView === 'map' ? 'hidden-mobile' : ''}`}
            >
              {activeTab === 'itinerary' && (
                <ItineraryPanel
                  lang={lang}
                  trip={activeTrip}
                  activeDayIndex={activeDayIndex}
                  onSelectDayIndex={setActiveDayIndex}
                  selectedStopId={selectedStopId}
                  ratesFromHkd={effectiveRates}
                  onAddDay={() =>
                    updateActiveTrip((tr) => ({
                      ...tr,
                      days: [
                        ...tr.days,
                        {
                          id: `day_${Date.now()}`,
                          title: `Day ${tr.days.length + 1}`,
                          stops: [],
                        },
                      ],
                    }))
                  }
                  onUpdateDayTitle={(dIdx, title) =>
                    updateActiveTrip((tr) => ({
                      ...tr,
                      days: tr.days.map((d, idx) => (idx === dIdx ? { ...d, title } : d)),
                    }))
                  }
                  onRemoveEmptyDay={(dIdx) => {
                    updateActiveTrip((tr) => ({
                      ...tr,
                      days: tr.days.filter((_, idx) => idx !== dIdx),
                    }));
                    setActiveDayIndex(-1);
                  }}
                  onOpenAddStop={(dIdx) => setStopModal({ open: true, dayIndex: dIdx, stop: null })}
                  onOpenEditStop={(dIdx, stop) =>
                    setStopModal({ open: true, dayIndex: dIdx, stop })
                  }
                  onMoveStop={handleMoveStop}
                  onMoveStopByDrag={handleMoveStopByDrag}
                  realRoutesByLegKey={realRoutesByLegKey}
                  routingDayIdx={routingDayIdx}
                  onFetchDayRealRoutes={handleFetchDayRealRoutes}
                  onCycleLegMode={(dIdx, stopId, nextMode) =>
                    updateActiveTrip((tr) => ({
                      ...tr,
                      days: tr.days.map((d, idx) =>
                        idx === dIdx
                          ? {
                              ...d,
                              stops: d.stops.map((s) =>
                                s.id === stopId ? { ...s, modeFromPrev: nextMode } : s,
                              ),
                            }
                          : d,
                      ),
                    }))
                  }
                  onDeleteStop={handleDeleteStop}
                  onLocateStop={(dIdx, stop) => {
                    setSelectedStopId(stop.id);
                    setActiveDayIndex(dIdx);
                    setFocusTarget({ lat: Number(stop.lat), lng: Number(stop.lng), zoom: 15 });
                    if (window.innerWidth <= 820) setMobileView('map');
                  }}
                  onOpenStopDetail={(dIdx, sIdx, stop) =>
                    setDetailPayload({ kind: 'stop', dayIndex: dIdx, stopIndex: sIdx, stop })
                  }
                  onSendToWishlist={(dIdx, stop) =>
                    updateActiveTrip((tr) => ({
                      ...tr,
                      days: tr.days.map((d, idx) =>
                        idx === dIdx ? { ...d, stops: d.stops.filter((s) => s.id !== stop.id) } : d,
                      ),
                      wishlist: [
                        {
                          ...stop,
                          name: typeof stop.name === 'string' ? stop.name : String(stop.id),
                        },
                        ...(tr.wishlist || []),
                      ],
                    }))
                  }
                  onAssignWishlistToDay={(wlId, targetIdx) =>
                    updateActiveTrip((tr) => {
                      const found = (tr.wishlist || []).find((w) => w.id === wlId);
                      if (!found) return tr;
                      return {
                        ...tr,
                        wishlist: (tr.wishlist || []).filter((w) => w.id !== wlId),
                        days: tr.days.map((d, idx) =>
                          idx === targetIdx ? { ...d, stops: [...d.stops, found as Stop] } : d,
                        ),
                      };
                    })
                  }
                  onRemoveWishlist={(wlId) =>
                    updateActiveTrip((tr) => ({
                      ...tr,
                      wishlist: (tr.wishlist || []).filter((w) => w.id !== wlId),
                    }))
                  }
                  onOpenGeoImport={() => setGeoImportOpen(true)}
                  onRemoveImportedTrack={handleRemoveImportedTrack}
                  onClearImportedTracks={handleClearImportedTracks}
                  onLocateTrack={(trk) => {
                    const firstPt = trk?.points?.[0];
                    if (Array.isArray(firstPt) && firstPt.length >= 2) {
                      setFocusTarget({
                        lat: Number(firstPt[0]),
                        lng: Number(firstPt[1]),
                        zoom: 13,
                      });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }
                  }}
                  onOpenAviation={() => {
                    setAviationSubTab('flights');
                    setActiveTab('aviation');
                    setMobileView('panel');
                  }}
                  onUpdateTripFlights={(nextFlights) =>
                    updateActiveTrip((tr) => ({ ...tr, flights: nextFlights }))
                  }
                  onStampStop={handleStampStopFromItinerary}
                  onNotify={notify}
                />
              )}

              <Suspense fallback={<PanelSkeleton />}>
                {activeTab === 'aviation' && (
                  <AviationHubPanel
                    lang={lang}
                    trip={activeTrip}
                    initialSubTab={aviationSubTab}
                    selectedAirportCode={selectedAirportCode}
                    selectedRadarAircraft={selectedRadarAircraft}
                    onClearSelectedRadarAircraft={() => setSelectedRadarAircraft(null)}
                    showAirportsLayer={showGlobalAirports}
                    onToggleAirportsLayer={setShowGlobalAirports}
                    showAdsbRadar={showAdsbRadar}
                    onToggleAdsbRadar={setShowAdsbRadar}
                    adsbStatus={adsbStatus}
                    onRefreshAdsbRadar={() => setAdsbRefreshNonce((n) => n + 1)}
                    showFlightArcs={showFlightArcs}
                    onToggleFlightArcs={setShowFlightArcs}
                    previewFlightArc={previewFlightArc}
                    onSetPreviewFlightArc={setPreviewFlightArc}
                    onLocatePlace={({ lat, lng, zoom = 11.5 }) => {
                      setFocusTarget({ lat, lng, zoom });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onFitFlightArc={(arc) => {
                      if (!arc) return;
                      setShowFlightArcs(true);
                      setFocusTarget({
                        lat: Number(arc.fromLat),
                        lng: Number(arc.fromLng),
                        bounds: [
                          [Number(arc.fromLat), Number(arc.fromLng)],
                          [Number(arc.toLat), Number(arc.toLng)],
                        ],
                        nonce: Date.now(),
                      });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onUpdateTripFlights={(nextFlights) =>
                      updateActiveTrip((tr) => ({ ...tr, flights: nextFlights }))
                    }
                    onNotify={notify}
                  />
                )}

                {activeTab === 'guide' && (
                  <DestinationGuidePanel
                    lang={lang}
                    trip={activeTrip}
                    userProfile={appState.userProfile}
                    initialSubTab={guideSubTab}
                    onUpdateUserProfile={(nextProfile) =>
                      setAppState((prev) => ({
                        ...prev,
                        userProfile: {
                          ...(prev.userProfile || {}),
                          ...nextProfile,
                        },
                      }))
                    }
                    onLocatePlace={({ lat, lng, zoom = 15 }) => {
                      setFocusTarget({ lat, lng, zoom });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onAddWishlistItem={(stopObj) =>
                      updateActiveTrip((tr) => ({
                        ...tr,
                        wishlist: [stopObj, ...(tr.wishlist || [])],
                      }))
                    }
                    onNotify={notify}
                  />
                )}

                {activeTab === 'rail' && (
                  <JapanRailPanel
                    lang={lang}
                    days={activeTrip?.days || []}
                    ratesFromHkd={effectiveRates}
                    nationwideRailToggles={nationwideRailToggles}
                    selectedRailHighlight={selectedRailHighlight}
                    onToggleNationwideRailLayer={(catId) =>
                      setNationwideRailToggles((prev) => ({ ...prev, [catId]: !prev[catId] }))
                    }
                    onSelectRailHighlight={(hl) => {
                      setSelectedRailHighlight(hl);
                      if (hl && window.innerWidth <= 820) setMobileView('map');
                    }}
                    onLocateStation={(poi) => {
                      setFocusTarget({ lat: poi.lat, lng: poi.lng, zoom: 15 });
                      setDetailPayload({ kind: 'osm', poi });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onAddStationToDay={handleAddGourmetToDay}
                  />
                )}

                {activeTab === 'gourmet' && (
                  <GourmetPanel
                    lang={lang}
                    gourmetList={allGourmet}
                    days={activeTrip?.days || []}
                    savedIds={validSavedGourmetIds}
                    visitedIds={validVisitedGourmetIds}
                    ratesFromHkd={effectiveRates}
                    onToggleBookmark={(id) =>
                      setAppState((prev) => ({
                        ...prev,
                        savedGourmetIds: prev.savedGourmetIds.includes(id)
                          ? prev.savedGourmetIds.filter((x) => x !== id)
                          : [...prev.savedGourmetIds, id],
                      }))
                    }
                    onToggleVisited={(id) =>
                      setAppState((prev) => ({
                        ...prev,
                        visitedGourmetIds: prev.visitedGourmetIds.includes(id)
                          ? prev.visitedGourmetIds.filter((x) => x !== id)
                          : [...prev.visitedGourmetIds, id],
                      }))
                    }
                    onAddGourmetToDay={handleAddGourmetToDay}
                    onLocateGourmet={(item) => {
                      setFocusTarget({
                        lat: Number(item.lat),
                        lng: Number(item.lng),
                        zoom: 16,
                      });
                      setDetailPayload({ kind: 'gourmet', item });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onAddCustomGourmet={(itemOrItems) => {
                      const batch = Array.isArray(itemOrItems) ? itemOrItems : [itemOrItems];
                      if (!batch.length) return;
                      setAppState((prev) => {
                        const merged = mergeGourmetLists(batch, prev.customGourmet || []);
                        return {
                          ...prev,
                          customGourmet: merged,
                          savedGourmetIds: [
                            ...new Set([
                              ...(prev.savedGourmetIds || []),
                              ...batch.map((x) => x.id),
                            ]),
                          ],
                        };
                      });
                    }}
                    onUpdateCustomGourmet={handleUpdateCustomGourmet}
                    onDeleteCustomGourmet={handleDeleteCustomGourmet}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'expenses' && (
                  <ExpensesPanel
                    lang={lang}
                    trip={activeTrip}
                    expenseSummary={expenseSummary}
                    ratesFromHkd={effectiveRates}
                    prefillExpense={prefillExpense}
                    onClearPrefill={() => setPrefillExpense(null)}
                    onAddExpense={(ex) =>
                      updateActiveTrip((tr) => ({ ...tr, expenses: [...(tr.expenses || []), ex] }))
                    }
                    onDeleteExpense={(exId) =>
                      updateActiveTrip((tr) => ({
                        ...tr,
                        expenses: (tr.expenses || []).filter((e) => e.id !== exId),
                      }))
                    }
                    onToggleSettled={(exId) =>
                      updateActiveTrip((tr) => ({
                        ...tr,
                        expenses: (tr.expenses || []).map((e) =>
                          e.id === exId ? { ...e, isSettled: !e.isSettled } : e,
                        ),
                      }))
                    }
                    onNotify={notify}
                  />
                )}

                {activeTab === 'packing' && (
                  <PackingPanel
                    lang={lang}
                    trip={activeTrip}
                    weather={weather}
                    packingTemplates={appState.packingTemplates}
                    onUpdatePacking={(nextPacking) =>
                      updateActiveTrip((tr) => ({ ...tr, packing: nextPacking }))
                    }
                    onSaveTemplate={(items) =>
                      setAppState((prev) => ({
                        ...prev,
                        packingTemplates: [
                          {
                            id: `tpl_${Date.now()}`,
                            name: `Template ${new Date().toISOString().slice(0, 10)}`,
                            items: JSON.parse(JSON.stringify(items)),
                          },
                          ...(prev.packingTemplates || []),
                        ],
                      }))
                    }
                    onNotify={notify}
                  />
                )}

                {activeTab === 'tools' && (
                  <ToolsPanel
                    lang={lang}
                    tripDefaultCurrency={
                      activeTrip?.defaultCurrency ||
                      getDefaultCurrencyForCountry(activeTrip?.country || 'JP')
                    }
                    fxState={fxState}
                    effectiveRates={effectiveRates}
                    customJpyPerHkd={appState.customJpyPerHkd}
                    onSetCustomJpyRate={(val) =>
                      setAppState((prev) => ({ ...prev, customJpyPerHkd: val }))
                    }
                    onRefreshFx={() => void refreshFx()}
                    onOpenGuideCulture={() => {
                      setGuideSubTab('culture');
                      setActiveTab('guide');
                      setMobileView('panel');
                    }}
                  />
                )}

                {activeTab === 'passport' && (
                  <TravelPassportPanel
                    lang={lang}
                    trips={appState.trips || []}
                    activeTrip={activeTrip}
                    userProfile={appState.userProfile}
                    expenseHkd={expenseSummary?.totalHkd || 0}
                    globeMode={globeMode}
                    showVisitedLayer={showVisitedCountries}
                    onToggleGlobeMode={(next) => {
                      setGlobeMode(next);
                      if (next) {
                        setReplayActive(false);
                        setShowVisitedCountries(true);
                      }
                    }}
                    onToggleVisitedLayer={setShowVisitedCountries}
                    onOpenGlobeFootprint={() => {
                      const next = !globeMode;
                      setGlobeMode(next);
                      if (next) {
                        setReplayActive(false);
                        setShowVisitedCountries(true);
                        if (window.innerWidth <= 820) setMobileView('map');
                      }
                    }}
                    onOpenPhotoDiscovery={() => setPhotoDiscoveryOpen(true)}
                    onStartTripReplay={() => {
                      setGlobeMode(false);
                      setReplayActive(true);
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onImportMemoriesArchive={(targetTripId, merged) => {
                      const tid = targetTripId || activeTrip?.id;
                      if (!tid || !merged) return;
                      setAppState((prev) => ({
                        ...prev,
                        trips: (prev.trips || []).map((tr) =>
                          tr.id === tid
                            ? {
                                ...tr,
                                stamps: merged.nextStamps as Trip['stamps'],
                                photoFootprints: merged.nextFootprints as unknown as Trip['photoFootprints'],
                              }
                            : tr,
                        ),
                      }));
                    }}
                    onSelectTrip={(id) => {
                      setReplayActive(false);
                      setAppState((p) => ({ ...p, activeTripId: id }));
                      setActiveDayIndex(-1);
                    }}
                    onPruneOrphanMedia={handlePruneOrphanMedia}
                    onSaveStamp={handleSaveStamp}
                    onBatchAddStamps={handleBatchAddStamps}
                    onDeleteStamp={handleDeleteStamp}
                    onUpdateUserProfile={(patch) =>
                      setAppState((prev) => ({
                        ...prev,
                        userProfile: {
                          ...(prev.userProfile || {}),
                          ...patch,
                        },
                      }))
                    }
                    onLocatePlace={({ lat, lng, zoom = 14 }) => {
                      setGlobeMode(false);
                      setReplayActive(false);
                      setFocusTarget({ lat, lng, zoom });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onNotify={notify}
                  />
                )}

                {activeTab === 'summary' && (
                  <SummaryPanel
                    lang={lang}
                    trip={activeTrip}
                    expenseSummary={expenseSummary}
                    ratesFromHkd={effectiveRates}
                    gourmetList={allGourmet}
                    savedGourmetIds={validSavedGourmetIds}
                    visitedGourmetIds={validVisitedGourmetIds}
                    onExportJson={() => exportStateAsJson(appState)}
                    onImportJsonFile={handleImportJsonFile}
                    onOpenGeoImport={() => setGeoImportOpen(true)}
                    onImportPhotoFootprints={(footprints) => {
                      if (!Array.isArray(footprints) || footprints.length === 0) return;
                      updateActiveTrip((tr) => ({
                        ...tr,
                        photoFootprints: [...(tr.photoFootprints || []), ...footprints],
                      }));
                    }}
                    onClearPhotoFootprints={() => {
                      if (!activeTrip) return;
                      void deleteTripMediaBlobs(activeTrip.id, 'photo_footprint');
                      updateActiveTrip((tr) => ({ ...tr, photoFootprints: [] }));
                      notify(t(lang, 'photos.clearedToast'));
                    }}
                    onOpenPassport={() => {
                      setActiveTab('passport');
                      setMobileView('panel');
                    }}
                    onOpenPhotoDiscovery={() => setPhotoDiscoveryOpen(true)}
                    onUpdateTripFlights={(nextFlights) =>
                      updateActiveTrip((tr) => ({ ...tr, flights: nextFlights }))
                    }
                    onNotify={notify}
                  />
                )}
              </Suspense>
            </section>

            <section
              className={`map-pane ${panelExpanded ? 'hidden-desktop' : ''} ${mobileView === 'panel' ? 'hidden-mobile' : ''}`}
            >
              <Suspense fallback={<PanelSkeleton compact />}>
                <JapanMapCanvas
                  lang={lang}
                  trip={activeTrip}
                  activeDayIndex={activeDayIndex}
                  selectedStopId={selectedStopId}
                  focusTarget={focusTarget}
                  gourmetList={allGourmet}
                  ratesFromHkd={effectiveRates}
                  pickMode={pickMode}
                  onPickCoords={(coords) => {
                    setPickedCoords(coords);
                    setPickMode(false);
                    setStopModal((prev) => ({ ...prev, open: true }));
                  }}
                  onCancelPick={() => {
                    setPickMode(false);
                    setStopModal((prev) => ({ ...prev, open: true }));
                  }}
                  onSelectStop={setSelectedStopId}
                  onOpenDetail={(payload) => {
                    if (payload?.kind === 'airport' && payload.airport?.iata) {
                      setSelectedAirportCode(payload.airport.iata);
                      setAviationSubTab('airports');
                      setActiveTab('aviation');
                      setMobileView('panel');
                      return;
                    }
                    if (payload?.kind === 'radar_aircraft' && payload.aircraft) {
                      setSelectedRadarAircraft(payload.aircraft);
                      setAviationSubTab('flights');
                      setActiveTab('aviation');
                      setMobileView('panel');
                      return;
                    }
                    setDetailPayload(payload);
                  }}
                  showGlobalAirports={showGlobalAirports}
                  onToggleGlobalAirports={setShowGlobalAirports}
                  showAdsbRadar={showAdsbRadar}
                  onToggleAdsbRadar={setShowAdsbRadar}
                  adsbRefreshNonce={adsbRefreshNonce}
                  onAdsbStatusChange={setAdsbStatus}
                  showFlightArcs={showFlightArcs}
                  onToggleFlightArcs={setShowFlightArcs}
                  previewFlightArc={previewFlightArc}
                  globeMode={globeMode}
                  onToggleGlobeMode={(next) => {
                    setGlobeMode(next);
                    if (next) setShowVisitedCountries(true);
                  }}
                  showVisitedCountries={showVisitedCountries}
                  onToggleVisitedCountries={setShowVisitedCountries}
                  visitedCountryCodes={passportStats.visitedCountries}
                  plannedCountryCodes={passportStats.plannedCountries}
                  replayActive={replayActive}
                  onToggleReplay={(next) => {
                    if (next) setGlobeMode(false);
                    setReplayActive(next);
                  }}
                  onNotify={notify}
                  nationwideRailToggles={nationwideRailToggles}
                  onToggleNationwideRailLayer={(catId) =>
                    setNationwideRailToggles((prev) => ({ ...prev, [catId]: !prev[catId] }))
                  }
                  onSetAllNationwideRailLayers={(on) =>
                    setNationwideRailToggles({
                      shinkansen: on,
                      jr: on,
                      metro: on,
                      private: on,
                      other: on,
                    })
                  }
                  selectedRailHighlight={selectedRailHighlight}
                  realRoutesByLegKey={realRoutesByLegKey}
                  onVisibleDayIndicesChange={setVisibleMapDayIndices}
                  onOpenRailTab={() => {
                    setActiveTab('rail');
                    setMobileView('panel');
                  }}
                  isVisible={
                    !panelExpanded &&
                    (mobileView === 'map' ||
                      typeof window === 'undefined' ||
                      window.innerWidth > 820)
                  }
                />
              </Suspense>
            </section>
          </main>

          <MobileBottomNav
            lang={lang}
            activeTab={activeTab}
            mobileView={mobileView}
            onSelectMobileView={setMobileView}
            onSelectTab={setActiveTab}
            onOpenSnapshots={() => setSnapshotsOpen(true)}
            onOpenChangelog={() => setChangelogOpen(true)}
          />

          <Suspense fallback={null}>
            {detailPayload && (
              <DetailDrawer
                lang={lang}
                detail={detailPayload}
                days={activeTrip?.days || []}
                ratesFromHkd={effectiveRates}
                onClose={() => setDetailPayload(null)}
                onEditStop={(dIdx, stop) => setStopModal({ open: true, dayIndex: dIdx, stop })}
                onDeleteStop={handleDeleteStop}
                onLogExpenseFromPlace={(name, estJpy, dayNum) => {
                  setPrefillExpense({ desc: name, amount: estJpy, currency: 'JPY', day: dayNum });
                  setActiveTab('expenses');
                  setMobileView('panel');
                }}
                onAddGourmetToDay={handleAddGourmetToDay}
                onToggleBookmark={(id) =>
                  setAppState((prev) => ({
                    ...prev,
                    savedGourmetIds: prev.savedGourmetIds.includes(id)
                      ? prev.savedGourmetIds.filter((x) => x !== id)
                      : [...prev.savedGourmetIds, id],
                  }))
                }
                onToggleVisited={(id) =>
                  setAppState((prev) => ({
                    ...prev,
                    visitedGourmetIds: prev.visitedGourmetIds.includes(id)
                      ? prev.visitedGourmetIds.filter((x) => x !== id)
                      : [...prev.visitedGourmetIds, id],
                  }))
                }
                onDeletePhotoFootprint={(photo) => {
                  if (!photo) return;
                  if (photo.mediaId) void deleteMediaBlob(photo.mediaId);
                  updateActiveTrip((tr) => ({
                    ...tr,
                    photoFootprints: (tr.photoFootprints || []).filter((p) => p.id !== photo.id),
                  }));
                }}
                onStampStop={handleStampStopFromItinerary}
                stampedStopIds={activeTripStampedStopIds}
                savedGourmetIds={validSavedGourmetIds}
                visitedGourmetIds={validVisitedGourmetIds}
              />
            )}

            {snapshotsOpen && (
              <TripVersionDrawer
                lang={lang}
                isOpen={snapshotsOpen}
                trip={activeTrip}
                ratesFromHkd={effectiveRates}
                onClose={() => setSnapshotsOpen(false)}
                onCreateSnapshot={(label) => handleCreateSnapshot(label, false)}
                onRestoreSnapshot={handleRestoreSnapshot}
                onDeleteSnapshot={(snapId) =>
                  updateActiveTrip((tr) => ({
                    ...tr,
                    snapshots: (tr.snapshots || []).filter((s) => s.id !== snapId),
                  }))
                }
              />
            )}

            {changelogOpen && (
              <ChangelogModal
                lang={lang}
                isOpen={changelogOpen}
                onClose={() => setChangelogOpen(false)}
              />
            )}

            {tripModal.open && (
              <TripFormModal
                lang={lang}
                isOpen={tripModal.open}
                initialTrip={tripModal.mode === 'edit' ? activeTrip : null}
                onClose={closeTripModal}
                onSave={handleSaveTripForm}
              />
            )}

            {stopModal.open && (
              <StopEditorModal
                lang={lang}
                isOpen={stopModal.open && !pickMode}
                days={activeTrip?.days || []}
                tripCountry={activeTrip?.country || 'JP'}
                initialDayIndex={stopModal.dayIndex}
                initialStop={stopModal.stop}
                pickedCoords={pickedCoords}
                onRequestMapPick={() => {
                  setPickMode(true);
                  if (window.innerWidth <= 820) setMobileView('map');
                }}
                onClose={() => {
                  closeStopModal();
                  clearPickedCoords();
                }}
                onSave={handleSaveStop}
              />
            )}

            {syncOpen && (
              <PrivateSyncModal
                lang={lang}
                isOpen={syncOpen}
                appState={appState}
                onClose={closeSyncModal}
                onApplyPullResult={handleApplyPullResult}
                onImportMultipleFiles={handleImportMultipleFiles}
                onNotify={notify}
              />
            )}

            {geoImportOpen && (
              <GeoImportModal
                lang={lang}
                isOpen={geoImportOpen}
                days={activeTrip?.days || []}
                onClose={() => setGeoImportOpen(false)}
                onConfirmImport={handleImportGeoData}
              />
            )}

            {photoDiscoveryOpen && (
              <PhotoTripDiscoveryModal
                lang={lang}
                isOpen={photoDiscoveryOpen}
                activeTripId={activeTrip?.id || ''}
                activeTripTitle={activeTrip?.title || ''}
                onClose={() => setPhotoDiscoveryOpen(false)}
                onMergeIntoActiveTrip={handleMergePhotoTripsIntoActive}
                onCreateDiscoveredTrips={handleCreateDiscoveredTrips}
                onNotify={notify}
              />
            )}
          </Suspense>

          {toast && <div className="toast-pill">{toast}</div>}

          {pwaNeedRefresh && (
            <div id="pwa-update-toast" className="pwa-update-toast no-print" role="status">
              <span>{t(lang, 'pwa.updateTitle')}</span>
              <div className="pwa-update-actions">
                <button
                  type="button"
                  className="pwa-update-btn"
                  onClick={() => void updateSwRef.current?.(true)}
                >
                  {t(lang, 'pwa.updateBtn')}
                </button>
                <button
                  type="button"
                  className="pwa-dismiss-btn"
                  onClick={() => setPwaNeedRefresh(false)}
                >
                  {t(lang, 'pwa.dismissBtn')}
                </button>
              </div>
            </div>
          )}

          {sharedTripPreview &&
            createPortal(
              <div
                className="modal-backdrop"
                onClick={() => {
                  setSharedTripPreview(null);
                  window.history.replaceState(
                    null,
                    '',
                    `${window.location.pathname}${window.location.search}`,
                  );
                }}
              >
                <div
                  className="modal-card"
                  id="shared-trip-import-modal"
                  style={{ maxWidth: 440 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="modal-header">
                    <strong style={{ fontSize: 14 }}>{t(lang, 'share.importTitle')}</strong>
                  </div>
                  <div
                    className="modal-body"
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                      {sharedTripPreview.title}
                    </div>
                    <div className="pill-row">
                      <span className="tag tag-blue num">
                        {(sharedTripPreview.days || []).length}D
                      </span>
                      <span className="tag num">
                        {(sharedTripPreview.days || []).reduce(
                          (acc, d) => acc + (d.stops?.length || 0),
                          0,
                        )}{' '}
                        stops
                      </span>
                      <span className="tag tag-green num">
                        {(sharedTripPreview.expenses || []).length} expenses
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: '#475569' }}>
                      {t(lang, 'share.importDesc')}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setSharedTripPreview(null);
                          window.history.replaceState(
                            null,
                            '',
                            `${window.location.pathname}${window.location.search}`,
                          );
                        }}
                      >
                        {t(lang, 'common.cancel')}
                      </button>
                      <button
                        type="button"
                        id="confirm-shared-trip-import-btn"
                        className="btn btn-sm btn-primary"
                        onClick={() => {
                          const newTrip = {
                            ...sharedTripPreview,
                            id: `trip_${Date.now()}`,
                            snapshots: [],
                          } as unknown as Trip;
                          setAppState((prev) => ({
                            ...prev,
                            trips: [newTrip, ...prev.trips],
                            activeTripId: newTrip.id,
                          }));
                          setActiveDayIndex(-1);
                          setSharedTripPreview(null);
                          window.history.replaceState(
                            null,
                            '',
                            `${window.location.pathname}${window.location.search}`,
                          );
                          notify(t(lang, 'share.importSuccess'));
                        }}
                      >
                        {t(lang, 'share.importConfirmBtn')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>,
              document.body,
            )}
        </div>
      </AppContext.Provider>
    </ErrorBoundary>
  );
}
