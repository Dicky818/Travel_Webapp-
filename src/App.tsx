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
import { useDialogA11y } from './hooks/useDialogA11y';
import { useLiveFxWeather } from './hooks/useLiveFxWeather';
import { useLocaleReady } from './hooks/useLocaleReady';
import { useRealRoutes } from './hooks/useRealRoutes';
import { useTripActions } from './hooks/useTripActions';
import { useUndoRedo } from './hooks/useUndoRedo';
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
  ThemeMode,
  Trip,
} from './types/travel';
import { deleteMediaBlob, deleteTripMediaBlobs } from './utils/db';
import { computeExpenseSummary } from './utils/expenses';
import { t } from './utils/i18n';
import type { FlightArcInput } from './utils/mapStyleBuilder';
import { computePassportStats, type AnyStamp } from './utils/passportEngine';
import type { SharedTripPayload } from './utils/shareLink';
import { parseShareTargetPayload, type ParsedShareTarget } from './utils/shareTargetParser';
import {
  exportStateAsJson,
  hydrateAppStateFromIdb,
  loadAppState,
  mergeGourmetLists,
  saveAppState,
} from './utils/storage';
import {
  applyThemeToDocument,
  getNextThemeMode,
  normalizeThemeMode,
  subscribeSystemThemeChange,
  type ResolvedTheme,
} from './utils/theme';
import { Radio, X } from 'lucide-react';
import { getEffectiveTripForPlanB } from './utils/itineraryDiagnostics';
import { computeNowModeState } from './utils/nowModeEngine';
import { getDefaultCurrencyForCountry } from './utils/tripImporter';
import { buildUrlWithQueryState, parseUrlQueryState } from './utils/urlState';

// Code-split all secondary panels, map canvas, and modals out of the initial cold-start bundle
const JapanMapCanvas = lazy(() => import('./components/JapanMapCanvas'));
const AviationHubPanel = lazy(() => import('./components/AviationHubPanel'));
const DestinationGuidePanel = lazy(() => import('./components/DestinationGuidePanel'));
const ExpensesPanel = lazy(() => import('./components/ExpensesPanel'));
const GourmetPanel = lazy(() => import('./components/GourmetPanel'));
const JapanRailPanel = lazy(() => import('./components/JapanRailPanel'));
const NowModePanel = lazy(() => import('./components/NowModePanel'));
const PackingPanel = lazy(() => import('./components/PackingPanel'));
const SummaryPanel = lazy(() => import('./components/SummaryPanel'));
const ToolsPanel = lazy(() => import('./components/ToolsPanel'));
const TravelPassportPanel = lazy(() => import('./components/TravelPassportPanel'));

const ChangelogModal = lazy(() => import('./components/ChangelogModal'));
const CommandPaletteModal = lazy(() => import('./components/CommandPaletteModal'));
const DetailDrawer = lazy(() => import('./components/DetailDrawer'));
const GeoImportModal = lazy(() => import('./components/GeoImportModal'));
const OfflineReadinessModal = lazy(() => import('./components/OfflineReadinessModal'));
const PhotoTripDiscoveryModal = lazy(() => import('./components/PhotoTripDiscoveryModal'));
const PrivateSyncModal = lazy(() => import('./components/PrivateSyncModal'));
const ShareTargetModal = lazy(() => import('./components/ShareTargetModal'));
const ShareTripModal = lazy(() => import('./components/ShareTripModal'));
const StopEditorModal = lazy(() => import('./components/StopEditorModal'));
const TripFormModal = lazy(() => import('./components/TripFormModal'));
const TripVersionDrawer = lazy(() => import('./components/TripVersionDrawer'));
const VaultModal = lazy(() => import('./components/VaultModal'));

interface PrefillExpenseDraft {
  desc: string;
  amount: number;
  currency: string;
  day: number;
}

export default function App() {
  const initialQuery = useMemo(
    () => (typeof window !== 'undefined' ? parseUrlQueryState(window.location.search) : {}),
    [],
  );

  const [appState, setAppState] = useState<AppState>(() => {
    const loaded = loadAppState();
    if (
      initialQuery.tripId &&
      loaded.trips.some((tr) => tr.id === initialQuery.tripId)
    ) {
      return { ...loaded, activeTripId: initialQuery.tripId };
    }
    return loaded;
  });
  const [activeTab, setActiveTab] = useState<ActiveTabId>(() => {
    if (initialQuery.tab) return initialQuery.tab;
    if (initialQuery.airport) return 'aviation';
    if (initialQuery.country) return 'guide';
    return 'itinerary';
  });
  const [guideSubTab, setGuideSubTab] = useState<GuideSubTabId>('emergency');
  const [guideCountryOverride, setGuideCountryOverride] = useState<string>(
    () => initialQuery.country || '',
  );
  const [aviationSubTab, setAviationSubTab] = useState<AviationSubTabId>(() =>
    initialQuery.airport ? 'airports' : 'flights',
  );
  const [selectedAirportCode, setSelectedAirportCode] = useState(() => initialQuery.airport || '');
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
  const [activeDayIndex, setActiveDayIndex] = useState(() =>
    initialQuery.dayIndex !== undefined ? initialQuery.dayIndex : -1,
  );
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
  const sharedImportDialogRef = useRef<HTMLDivElement | null>(null);

  const [detailPayload, setDetailPayload] = useState<MapDetailPayload | null>(null);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [offlineCheckerOpen, setOfflineCheckerOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState<boolean>(() => Boolean(initialQuery.openVault));
  const [planBDayIds, setPlanBDayIds] = useState<Record<string, boolean>>({});
  const [nowBannerDismissed, setNowBannerDismissed] = useState(false);
  const [quickShareOpen, setQuickShareOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [photoDiscoveryOpen, setPhotoDiscoveryOpen] = useState(false);
  const [geoImportOpen, setGeoImportOpen] = useState(false);
  const [sharedTripPreview, setSharedTripPreview] = useState<SharedTripPayload | null>(null);
  const [shareTargetPayload, setShareTargetPayload] = useState<ParsedShareTarget | null>(() =>
    parseShareTargetPayload({
      shareTitle: initialQuery.shareTitle,
      shareText: initialQuery.shareText,
      shareUrl: initialQuery.shareUrl,
    }),
  );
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
  const [toast, setToast] = useState<{ msg: string; allowUndo?: boolean } | null>(null);

  const lang = appState.lang || 'zh-HK';
  const themeMode = normalizeThemeMode(appState.theme);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    applyThemeToDocument(themeMode),
  );

  // Subscribe to dynamic locale loads & inject only the active language's CJK font
  useLocaleReady(lang);

  // Sync theme to document root & subscribe to OS preference changes in 'system' mode
  useEffect(() => {
    setResolvedTheme(applyThemeToDocument(themeMode));
    if (themeMode !== 'system') return;
    return subscribeSystemThemeChange(() => {
      setResolvedTheme(applyThemeToDocument('system'));
    });
  }, [themeMode]);

  const handleChangeTheme = useCallback((nextMode: ThemeMode) => {
    setAppState((prev) => ({ ...prev, theme: nextMode }));
  }, []);

  const handleCycleTheme = useCallback(() => {
    setAppState((prev) => ({ ...prev, theme: getNextThemeMode(normalizeThemeMode(prev.theme)) }));
  }, []);

  const dismissSharedTripImport = useCallback(() => {
    setSharedTripPreview(null);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);

  useDialogA11y(Boolean(sharedTripPreview), dismissSharedTripImport, sharedImportDialogRef);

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
  const activeTripRef = useRef<Trip | undefined>(activeTrip);
  activeTripRef.current = activeTrip;

  const {
    recordUndoPoint,
    consumeUndo,
    consumeRedo,
    canUndo,
    canRedo,
    undoCount,
    redoCount,
  } = useUndoRedo(activeTrip?.id);

  // Bidirectional Query String deep-link sync (?trip=&tab=&day=&country=&airport=), preserving #hash
  useEffect(() => {
    if (typeof window === 'undefined' || shareTargetPayload) return;
    const nextUrl = buildUrlWithQueryState(window.location.href, {
      tripId: activeTrip?.id,
      tab: activeTab,
      dayIndex: activeDayIndex,
      country: activeTab === 'guide' ? guideCountryOverride || undefined : '',
      airport: activeTab === 'aviation' ? selectedAirportCode || undefined : '',
    });
    const currUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    activeTrip?.id,
    activeTab,
    activeDayIndex,
    guideCountryOverride,
    selectedAirportCode,
    shareTargetPayload,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (): void => {
      const q = parseUrlQueryState(window.location.search);
      if (q.tab) setActiveTab(q.tab);
      if (q.openVault) setVaultOpen(true);
      if (q.dayIndex !== undefined) setActiveDayIndex(q.dayIndex);
      if (q.airport) {
        setSelectedAirportCode(q.airport);
        setAviationSubTab('airports');
      }
      if (q.country) setGuideCountryOverride(q.country);
      if (q.tripId) {
        setAppState((prev) =>
          prev.trips.some((tr) => tr.id === q.tripId) ? { ...prev, activeTripId: q.tripId! } : prev,
        );
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    setPlanBDayIds({});
    setNowBannerDismissed(false);
  }, [activeTrip?.id]);

  const notify = useCallback((msg: string, allowUndo = false) => {
    setToast({ msg, allowUndo });
    setTimeout(() => {
      setToast((curr) => (curr && curr.msg === msg ? null : curr));
    }, 3400);
  }, []);

  const updateActiveTrip = useCallback(
    (updater: (tr: Trip) => Trip) => {
      if (activeTripRef.current) {
        recordUndoPoint(activeTripRef.current);
      }
      setAppState((prev) => ({
        ...prev,
        trips: prev.trips.map((tr) => (tr.id === prev.activeTripId ? updater(tr) : tr)),
      }));
    },
    [recordUndoPoint],
  );

  const handleTogglePlanBDay = useCallback(
    (dayId: string) => {
      setPlanBDayIds((prev) => {
        const nextVal = !prev[dayId];
        notify(t(lang, nextVal ? 'planB.enabledToast' : 'planB.disabledToast'));
        return { ...prev, [dayId]: nextVal };
      });
    },
    [lang, notify],
  );

  const handleApplyOptimizedDayOrder = useCallback(
    (dIdx: number, orderedStopIds: string[]) => {
      if (!orderedStopIds.length) return;
      updateActiveTrip((tr) => ({
        ...tr,
        days: (tr.days || []).map((day, idx) => {
          if (idx !== dIdx) return day;
          const byId = new Map((day.stops || []).map((s) => [s.id, s]));
          const reordered: Stop[] = [];
          const seen = new Set<string>();
          for (const id of orderedStopIds) {
            const found = byId.get(id);
            if (found && !seen.has(id)) {
              reordered.push(found);
              seen.add(id);
            }
          }
          for (const s of day.stops || []) {
            if (!seen.has(s.id)) reordered.push(s);
          }
          return { ...day, stops: reordered };
        }),
      }));
      notify(t(lang, 'diag.optimizeAppliedToast'), true);
    },
    [lang, notify, updateActiveTrip],
  );

  const nowOverview = useMemo(() => computeNowModeState(activeTrip), [activeTrip]);
  const isInTrip = nowOverview.phase === 'in_trip';

  const mapTrip = useMemo(
    () => getEffectiveTripForPlanB(activeTrip, planBDayIds),
    [activeTrip, planBDayIds],
  );

  const handleUndo = useCallback(() => {
    const curr = activeTripRef.current;
    if (!curr) return;
    const entry = consumeUndo(curr);
    if (!entry) return;
    setAppState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) => (tr.id === curr.id ? entry.trip : tr)),
    }));
    notify(t(lang, 'undo.undoneToast', { left: Math.max(0, undoCount - 1) }), false);
  }, [consumeUndo, lang, notify, undoCount]);

  const handleRedo = useCallback(() => {
    const curr = activeTripRef.current;
    if (!curr) return;
    const entry = consumeRedo(curr);
    if (!entry) return;
    setAppState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) => (tr.id === curr.id ? entry.trip : tr)),
    }));
    notify(t(lang, 'undo.redoneToast', { left: Math.max(0, redoCount - 1) }), false);
  }, [consumeRedo, lang, notify, redoCount]);

  // Global keyboard shortcuts: ⌘K / Ctrl+K (Command Palette) & ⌘Z / ⌘⇧Z (30-step Undo/Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable) return;

      if (key === 'z') {
        if (e.shiftKey) {
          if (canRedo) {
            e.preventDefault();
            handleRedo();
          }
        } else if (canUndo) {
          e.preventDefault();
          handleUndo();
        }
      } else if (key === 'y' && e.ctrlKey && !e.metaKey && canRedo) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUndo, canRedo, handleUndo, handleRedo]);

  const { fxState, weather, effectiveRates, refreshFx } = useLiveFxWeather(
    activeTrip,
    appState.customJpyPerHkd,
  );

  const {
    realRoutesByLegKey,
    routingDayIdx,
    setVisibleMapDayIndices,
    handleFetchDayRealRoutes,
  } = useRealRoutes(mapTrip ?? undefined, activeDayIndex, lang, notify);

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
          <a href="#main-content" className="skip-link">
            {t(lang, 'a11y.skipToContent')}
          </a>
          <TopBar
            lang={lang}
            onChangeLang={(nextLang) => setAppState((p) => ({ ...p, lang: nextLang }))}
            themeMode={themeMode}
            onCycleTheme={handleCycleTheme}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenOfflineChecker={() => setOfflineCheckerOpen(true)}
            onOpenVault={() => setVaultOpen(true)}
            isInTrip={isInTrip}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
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

          {isInTrip && activeTab !== 'now' && !nowBannerDismissed && (
            <div id="now-mode-banner" className="now-mode-banner no-print" role="region">
              <div className="now-mode-banner-left">
                <Radio size={14} style={{ color: 'var(--live-green)', flexShrink: 0 }} />
                <span>
                  {t(lang, 'now.bannerText', {
                    day: nowOverview.activeDayIndex + 1,
                    title: activeTrip?.title || '',
                  })}
                </span>
              </div>
              <div className="now-mode-banner-actions">
                <button
                  type="button"
                  id="now-mode-banner-enter-btn"
                  className="btn btn-xs btn-live"
                  onClick={() => {
                    setActiveTab('now');
                    setMobileView('panel');
                  }}
                >
                  {t(lang, 'now.bannerEnterBtn')}
                </button>
                <button
                  type="button"
                  className="btn btn-xs"
                  aria-label={t(lang, 'common.close')}
                  onClick={() => setNowBannerDismissed(true)}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          )}

          <main className="workspace-split">
            <section
              id="main-content"
              tabIndex={-1}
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
                  planBDayIds={planBDayIds}
                  onTogglePlanBDay={handleTogglePlanBDay}
                  onApplyOptimizedDayOrder={handleApplyOptimizedDayOrder}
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
                {activeTab === 'now' && (
                  <NowModePanel
                    lang={lang}
                    trip={activeTrip}
                    weather={weather}
                    effectiveRates={effectiveRates}
                    baseCurrency={appState.baseCurrency || 'HKD'}
                    planBDayIds={planBDayIds}
                    onTogglePlanBDay={handleTogglePlanBDay}
                    onLocateStop={(dIdx, stop) => {
                      setSelectedStopId(stop.id);
                      setActiveDayIndex(dIdx);
                      setFocusTarget({ lat: Number(stop.lat), lng: Number(stop.lng), zoom: 15, nonce: Date.now() });
                      if (window.innerWidth <= 820) setMobileView('map');
                    }}
                    onOpenVault={() => setVaultOpen(true)}
                    onOpenEmergencyGuide={() => {
                      setGuideSubTab('emergency');
                      setActiveTab('guide');
                      setMobileView('panel');
                    }}
                    onOpenAviation={() => {
                      setAviationSubTab('flights');
                      setActiveTab('aviation');
                      setMobileView('panel');
                    }}
                  />
                )}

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
                    selectedCountryCode={guideCountryOverride}
                    onSelectCountryCode={setGuideCountryOverride}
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
                    onOpenVault={() => setVaultOpen(true)}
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
                  trip={mapTrip}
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
                  resolvedTheme={resolvedTheme}
                />
              </Suspense>
            </section>
          </main>

          <MobileBottomNav
            lang={lang}
            activeTab={activeTab}
            mobileView={mobileView}
            themeMode={themeMode}
            onCycleTheme={handleCycleTheme}
            onOpenOfflineChecker={() => setOfflineCheckerOpen(true)}
            onOpenVault={() => setVaultOpen(true)}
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

            {commandPaletteOpen && (
              <CommandPaletteModal
                open={commandPaletteOpen}
                onClose={() => setCommandPaletteOpen(false)}
                lang={lang}
                themeMode={themeMode}
                activeTrip={activeTrip}
                trips={appState.trips}
                ratesFromHkd={effectiveRates}
                baseCurrency={appState.baseCurrency || 'HKD'}
                canUndo={canUndo}
                canRedo={canRedo}
                onSelectTab={(tab) => {
                  setActiveTab(tab);
                  setMobileView('panel');
                }}
                onSelectTrip={(id) => {
                  setAppState((p) => ({ ...p, activeTripId: id }));
                  setActiveDayIndex(-1);
                }}
                onFocusStop={(stopId, dayIdx, lat, lng) => {
                  setActiveTab('itinerary');
                  setSelectedStopId(stopId);
                  setActiveDayIndex(dayIdx);
                  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
                    setFocusTarget({ lat: Number(lat), lng: Number(lng), zoom: 15, nonce: Date.now() });
                  }
                  if (window.innerWidth <= 820) setMobileView('map');
                }}
                onSelectAirport={(iata) => {
                  setSelectedAirportCode(iata);
                  setAviationSubTab('airports');
                  setActiveTab('aviation');
                  setMobileView('panel');
                }}
                onSelectGuideCountry={(iso2) => {
                  setGuideCountryOverride(iso2);
                  setActiveTab('guide');
                  setMobileView('panel');
                }}
                onChangeTheme={handleChangeTheme}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onNewTrip={() => setTripModal({ open: true, mode: 'new' })}
                onOpenSnapshots={() => setSnapshotsOpen(true)}
                onOpenOfflineChecker={() => setOfflineCheckerOpen(true)}
                onOpenVault={() => setVaultOpen(true)}
                onOpenShareTrip={() => setQuickShareOpen(true)}
                onExportJson={() => exportStateAsJson(appState)}
                onToggleGlobe={() => {
                  setGlobeMode((v) => {
                    const next = !v;
                    if (next) setShowVisitedCountries(true);
                    return next;
                  });
                  if (window.innerWidth <= 820) setMobileView('map');
                }}
                onStartReplay={() => {
                  setGlobeMode(false);
                  setReplayActive(true);
                  if (window.innerWidth <= 820) setMobileView('map');
                }}
              />
            )}

            {vaultOpen && (
              <VaultModal
                open={vaultOpen}
                onClose={() => setVaultOpen(false)}
                lang={lang}
                activeTrip={activeTrip}
                onNotify={notify}
              />
            )}

            {offlineCheckerOpen && (
              <OfflineReadinessModal
                open={offlineCheckerOpen}
                onClose={() => setOfflineCheckerOpen(false)}
                lang={lang}
                activeTrip={activeTrip}
                weatherReady={Boolean(weather && weather.cacheStatus !== 'offline')}
                onAfterPreload={() => notify(t(lang, 'offline.preloadDone'))}
              />
            )}

            {quickShareOpen && (
              <ShareTripModal
                lang={lang}
                isOpen={quickShareOpen}
                trip={activeTrip}
                onClose={() => setQuickShareOpen(false)}
                onNotify={notify}
              />
            )}

            {shareTargetPayload && (
              <ShareTargetModal
                payload={shareTargetPayload}
                lang={lang}
                days={activeTrip?.days || []}
                defaultLat={Number(activeTrip?.days?.[0]?.stops?.[0]?.lat) || 35.6812}
                defaultLng={Number(activeTrip?.days?.[0]?.stops?.[0]?.lng) || 139.7671}
                onClose={() => {
                  setShareTargetPayload(null);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(
                      null,
                      '',
                      buildUrlWithQueryState(window.location.href, { clearShareTarget: true }),
                    );
                  }
                }}
                onAddStop={(dIdx, stopData) => {
                  const newStop: Stop = {
                    id: `st_share_${Date.now()}`,
                    name: stopData.name,
                    category: stopData.category,
                    time: stopData.time,
                    stayMin: stopData.stayMin,
                    lat: stopData.lat,
                    lng: stopData.lng,
                    notes: stopData.notes,
                    modeFromPrev: 'rail',
                  };
                  updateActiveTrip((tr) => ({
                    ...tr,
                    days: tr.days.map((d, idx) =>
                      idx === dIdx ? { ...d, stops: [...(d.stops || []), newStop] } : d,
                    ),
                  }));
                  setActiveTab('itinerary');
                  setActiveDayIndex(dIdx);
                  setSelectedStopId(newStop.id);
                  setFocusTarget({ lat: stopData.lat, lng: stopData.lng, zoom: 15, nonce: Date.now() });
                  notify(t(lang, 'shareTarget.addedToast', { name: stopData.name }), true);
                }}
                onAddWishlist={(item) => {
                  updateActiveTrip((tr) => ({
                    ...tr,
                    wishlist: [
                      {
                        id: `wl_share_${Date.now()}`,
                        name: item.name,
                        category: item.category,
                        lat: item.lat,
                        lng: item.lng,
                        notes: item.notes,
                      },
                      ...(tr.wishlist || []),
                    ],
                  }));
                  setActiveTab('itinerary');
                  notify(t(lang, 'shareTarget.addedToast', { name: item.name }), true);
                }}
              />
            )}
          </Suspense>

          {toast && (
            <div className="toast-pill toast" role="status" aria-live="polite" aria-atomic="true">
              <span>{toast.msg}</span>
              {(toast.allowUndo || canUndo) && toast.msg !== t(lang, 'undo.undoneToast', { left: undoCount }) && canUndo && (
                <button
                  type="button"
                  id="toast-undo-btn"
                  className="toast-action-btn"
                  onClick={handleUndo}
                >
                  {t(lang, 'undo.toastAction')}
                </button>
              )}
            </div>
          )}

          {pwaNeedRefresh && (
            <div id="pwa-update-toast" className="pwa-update-toast no-print" role="status" aria-live="polite">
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
              <div className="modal-backdrop" onClick={dismissSharedTripImport}>
                <div
                  ref={sharedImportDialogRef}
                  className="modal-card"
                  id="shared-trip-import-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="shared-trip-import-title"
                  tabIndex={-1}
                  style={{ maxWidth: 440 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="modal-header">
                    <strong id="shared-trip-import-title" style={{ fontSize: 14 }}>
                      {t(lang, 'share.importTitle')}
                    </strong>
                  </div>
                  <div
                    className="modal-body"
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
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
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
                      {t(lang, 'share.importDesc')}
                    </p>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={dismissSharedTripImport}
                      >
                        {t(lang, 'common.cancel')}
                      </button>
                      <button
                        type="button"
                        id="confirm-shared-trip-import-btn"
                        className="btn btn-sm btn-primary"
                        data-autofocus="true"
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
