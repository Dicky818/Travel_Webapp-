import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { registerSW } from 'virtual:pwa-register';
import AviationHubPanel from './components/AviationHubPanel';
import ChangelogModal from './components/ChangelogModal';
import DestinationGuidePanel from './components/DestinationGuidePanel';
import DetailDrawer from './components/DetailDrawer';
import ErrorBoundary from './components/ErrorBoundary';
import ExpensesPanel from './components/ExpensesPanel';
import GeoImportModal from './components/GeoImportModal';
import GourmetPanel from './components/GourmetPanel';
import ItineraryPanel from './components/ItineraryPanel';
import JapanMapCanvas from './components/JapanMapCanvas';
import JapanRailPanel from './components/JapanRailPanel';
import KpiStrip from './components/KpiStrip';
import MobileBottomNav from './components/MobileBottomNav';
import PackingPanel from './components/PackingPanel';
import PhotoTripDiscoveryModal from './components/PhotoTripDiscoveryModal';
import PrivateSyncModal from './components/PrivateSyncModal';
import StopEditorModal from './components/StopEditorModal';
import SummaryPanel from './components/SummaryPanel';
import ToolsPanel from './components/ToolsPanel';
import TopBar from './components/TopBar';
import TravelPassportPanel from './components/TravelPassportPanel';
import TripFormModal from './components/TripFormModal';
import TripVersionDrawer from './components/TripVersionDrawer';
import { matchCityCoords } from './data/japanCities';
import { fetchLiveFxFromHkd, readCachedFx } from './services/fxApi';
import {
  buildLegCacheKey,
  fetchDayRealRoutes,
  fetchRealLegRoute,
  isRoutableMode,
} from './services/routingApi';
import { fetchJapanWeather } from './services/weatherApi';
import { getEffectiveRates } from './utils/currency';
import {
  deleteMediaBlob,
  deleteTripMediaBlobs,
  getAllCachedRoutes,
  pruneOrphanMediaBlobs,
} from './utils/db';
import { computeExpenseSummary } from './utils/expenses';
import { haversineKm } from './utils/geo';
import { applyDocumentLang, pickLocalized, t } from './utils/i18n';
import { generateSmartPackingList } from './utils/packingEngine';
import { computePassportStats, createStampRecord } from './utils/passportEngine';
import { createTripSnapshot } from './utils/snapshots';
import {
  exportStateAsJson,
  hydrateAppStateFromIdb,
  loadAppState,
  mergeGourmetLists,
  parseImportedBackupJson,
  saveAppState,
} from './utils/storage';
import { extractTripsFromJsonText, getDefaultCurrencyForCountry } from './utils/tripImporter';

export default function App() {
  const [appState, setAppState] = useState(() => loadAppState());
  const [activeTab, setActiveTab] = useState('itinerary');
  const [guideSubTab, setGuideSubTab] = useState('emergency');
  const [aviationSubTab, setAviationSubTab] = useState('flights');
  const [selectedAirportCode, setSelectedAirportCode] = useState('');
  const [showGlobalAirports, setShowGlobalAirports] = useState(false);
  const [showAdsbRadar, setShowAdsbRadar] = useState(false);
  const [adsbRefreshNonce, setAdsbRefreshNonce] = useState(0);
  const [adsbStatus, setAdsbStatus] = useState({ loading: false, count: 0, rateLimited: false, error: '' });
  const [selectedRadarAircraft, setSelectedRadarAircraft] = useState(null);
  const [showFlightArcs, setShowFlightArcs] = useState(true);
  const [previewFlightArc, setPreviewFlightArc] = useState(null);
  const [globeMode, setGlobeMode] = useState(false);
  const [showVisitedCountries, setShowVisitedCountries] = useState(false);
  const [replayActive, setReplayActive] = useState(false);
  const [mobileView, setMobileView] = useState('panel'); // 'panel' | 'map'
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [activeDayIndex, setActiveDayIndex] = useState(-1);
  const [selectedStopId, setSelectedStopId] = useState('');
  const [focusTarget, setFocusTarget] = useState(null);
  const [nationwideRailToggles, setNationwideRailToggles] = useState({
    shinkansen: false,
    jr: false,
    metro: false,
    private: false,
    other: false,
  });
  const [selectedRailHighlight, setSelectedRailHighlight] = useState(null);
  const [realRoutesByLegKey, setRealRoutesByLegKey] = useState({});
  const [routingDayIdx, setRoutingDayIdx] = useState(null);
  const [visibleMapDayIndices, setVisibleMapDayIndices] = useState(null);
  const [pwaNeedRefresh, setPwaNeedRefresh] = useState(false);
  const updateSwRef = useRef(null);
  const userEditedRef = useRef(false);
  const skipNextSaveRef = useRef(true);
  const realRoutesRef = useRef({});
  const inFlightLegKeysRef = useRef(new Set());
  realRoutesRef.current = realRoutesByLegKey;

  const [detailPayload, setDetailPayload] = useState(null);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [photoDiscoveryOpen, setPhotoDiscoveryOpen] = useState(false);
  const [geoImportOpen, setGeoImportOpen] = useState(false);
  const [sharedTripPreview, setSharedTripPreview] = useState(null);
  const [tripModal, setTripModal] = useState({ open: false, mode: 'new' });
  const [stopModal, setStopModal] = useState({
    open: false,
    dayIndex: 0,
    stop: null,
  });
  const [pickMode, setPickMode] = useState(false);
  const [pickedCoords, setPickedCoords] = useState(null);
  const [prefillExpense, setPrefillExpense] = useState(null);
  const [toast, setToast] = useState('');

  const [fxState, setFxState] = useState(() => readCachedFx() || { rates: null, live: false, source: 'Offline', date: '' });
  const [weather, setWeather] = useState(null);

  const lang = appState.lang || 'zh-HK';

  useEffect(() => {
    applyDocumentLang(lang);
  }, [lang]);

  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    userEditedRef.current = true;
    saveAppState(appState);
  }, [appState]);

  // Hydrate newer state from IndexedDB & load cached real road/rail routes on startup
  useEffect(() => {
    let active = true;
    hydrateAppStateFromIdb().then((newerState) => {
      if (active && newerState && !userEditedRef.current) {
        skipNextSaveRef.current = true;
        setAppState(newerState);
      }
    });
    getAllCachedRoutes().then((routesMap) => {
      if (active && routesMap && Object.keys(routesMap).length > 0) {
        setRealRoutesByLegKey((prev) => ({ ...routesMap, ...prev }));
      }
    });
    const checkShareHash = () => {
      if (typeof window === 'undefined' || !window.location.hash.startsWith('#share=')) return;
      const currentHash = window.location.hash;
      import('./utils/shareLink')
        .then(({ decodeTripFromShareHash }) => decodeTripFromShareHash(currentHash))
        .then((decoded) => {
          if (active && decoded) {
            setSharedTripPreview(decoded);
          } else if (active) {
            window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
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

  // Fetch live FX once at startup
  useEffect(() => {
    fetchLiveFxFromHkd(false).then(setFxState);
  }, []);

  // Fetch live weather for active trip region/coords
  useEffect(() => {
    if (!activeTrip) return;
    const city = matchCityCoords(activeTrip.region, activeTrip.days);
    fetchJapanWeather(city.lat, city.lng, city.id).then(setWeather);
  }, [activeTrip?.id, activeTrip?.region]);

  const effectiveRates = useMemo(
    () => getEffectiveRates(fxState?.rates, appState.customJpyPerHkd),
    [fxState, appState.customJpyPerHkd],
  );

  const expenseSummary = useMemo(
    () =>
      computeExpenseSummary(
        activeTrip?.expenses || [],
        activeTrip?.members || [],
        effectiveRates,
      ),
    [activeTrip, effectiveRates],
  );

  const allGourmet = useMemo(
    () => appState.customGourmet || [],
    [appState.customGourmet],
  );

  const validGourmetIdSet = useMemo(
    () => new Set(allGourmet.map((g) => g.id)),
    [allGourmet],
  );

  const validSavedGourmetIds = useMemo(
    () => (appState.savedGourmetIds || []).filter((id) => validGourmetIdSet.has(id)),
    [appState.savedGourmetIds, validGourmetIdSet],
  );

  const validVisitedGourmetIds = useMemo(
    () => (appState.visitedGourmetIds || []).filter((id) => validGourmetIdSet.has(id)),
    [appState.visitedGourmetIds, validGourmetIdSet],
  );

  // Auto-resolve real road/rail routes for currently visible days (OSRM + local OSM rail tracks)
  useEffect(() => {
    const days = activeTrip?.days || [];
    if (!days.length) return undefined;

    const targetIndices = Array.isArray(visibleMapDayIndices)
      ? visibleMapDayIndices
      : activeDayIndex >= 0
        ? [activeDayIndex]
        : days.map((_, idx) => idx);

    const pendingLegs = [];
    for (const dIdx of targetIndices) {
      const stops = days[dIdx]?.stops || [];
      for (let i = 1; i < stops.length; i += 1) {
        const a = stops[i - 1];
        const b = stops[i];
        const mode = b?.modeFromPrev || 'rail';
        if (!isRoutableMode(mode)) continue;
        const aLat = Number(a?.lat);
        const aLng = Number(a?.lng);
        const bLat = Number(b?.lat);
        const bLng = Number(b?.lng);
        if (
          !Number.isFinite(aLat) ||
          !Number.isFinite(aLng) ||
          !Number.isFinite(bLat) ||
          !Number.isFinite(bLng)
        ) {
          continue;
        }
        const straightKm = haversineKm([aLat, aLng], [bLat, bLng]);
        if (straightKm < 0.05 || straightKm > 900) continue;
        const key = buildLegCacheKey(mode, a, b);
        if (!key || realRoutesRef.current[key] || inFlightLegKeysRef.current.has(key)) continue;
        pendingLegs.push({ key, mode, a, b });
      }
    }

    if (pendingLegs.length === 0) return undefined;

    const ctrl = new AbortController();
    let cancelled = false;
    pendingLegs.forEach((leg) => inFlightLegKeysRef.current.add(leg.key));

    (async () => {
      let networkCalls = 0;
      for (const leg of pendingLegs) {
        if (cancelled || ctrl.signal.aborted) break;
        try {
          if (networkCalls > 0) {
            await new Promise((resolve) => setTimeout(resolve, 220));
            if (cancelled || ctrl.signal.aborted) break;
          }
          const res = await fetchRealLegRoute(leg.mode, leg.a, leg.b, ctrl.signal);
          if (res?.fromNetwork) networkCalls += 1;
          if (!cancelled && res?.record) {
            setRealRoutesByLegKey((prev) => ({ ...prev, [leg.key]: res.record }));
          }
        } catch {
          // Non-fatal; fallback straight/dashed line remains visible
        } finally {
          inFlightLegKeysRef.current.delete(leg.key);
        }
      }
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
      pendingLegs.forEach((leg) => inFlightLegKeysRef.current.delete(leg.key));
    };
  }, [activeTrip, visibleMapDayIndices, activeDayIndex]);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 3000);
  };

  const updateActiveTrip = (updater) => {
    setAppState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === prev.activeTripId ? updater(tr) : tr,
      ),
    }));
  };

  // Trip CRUD
  const handleSaveTripForm = (payload) => {
    if (tripModal.mode === 'edit' && activeTrip) {
      updateActiveTrip((tr) => {
        const nextDays = [...(tr.days || [])];
        while (nextDays.length < payload.daysCount) {
          nextDays.push({
            id: `day_${Date.now()}_${nextDays.length}`,
            title: `Day ${nextDays.length + 1}`,
            stops: [],
          });
        }
        return {
          ...tr,
          title: payload.title,
          country: payload.country || tr.country || 'JP',
          defaultCurrency:
            payload.defaultCurrency || getDefaultCurrencyForCountry(payload.country || 'JP'),
          region: payload.region,
          startDate: payload.startDate,
          budgetHkd: payload.budgetHkd,
          members: payload.members,
          days: nextDays.slice(0, payload.daysCount),
        };
      });
    } else {
      const days = Array.from({ length: payload.daysCount }, (_, idx) => ({
        id: `day_${Date.now()}_${idx}`,
        title: `Day ${idx + 1}`,
        stops: [],
      }));
      const newTrip = {
        id: `trip_${Date.now()}`,
        title: payload.title,
        country: payload.country || 'JP',
        defaultCurrency:
          payload.defaultCurrency || getDefaultCurrencyForCountry(payload.country || 'JP'),
        region: payload.region,
        startDate: payload.startDate,
        budgetHkd: payload.budgetHkd,
        members: payload.members,
        flights: [],
        accommodations: [],
        days,
        wishlist: [],
        expenses: [],
        packing: generateSmartPackingList({
          days: payload.daysCount,
          country: payload.country || 'JP',
        }),
        snapshots: [],
      };
      setAppState((prev) => ({
        ...prev,
        trips: [newTrip, ...prev.trips],
        activeTripId: newTrip.id,
      }));
      setActiveDayIndex(-1);
    }
    setTripModal({ open: false, mode: 'new' });
  };

  const mergeImportedTrips = (incomingTrips) => {
    if (!Array.isArray(incomingTrips) || incomingTrips.length === 0) return;
    setAppState((prev) => {
      const incomingMap = new Map(incomingTrips.map((tr) => [tr.id, tr]));
      const kept = prev.trips.filter((tr) => !incomingMap.has(tr.id));
      const merged = [...incomingTrips, ...kept];
      return {
        ...prev,
        trips: merged,
        activeTripId: incomingTrips[0].id,
      };
    });
    setActiveDayIndex(-1);
  };

  const handleImportGeoData = ({ stops = [], tracks = [], targetDayIndex = -1 }) => {
    updateActiveTrip((tr) => {
      const nextWishlist =
        targetDayIndex === -1 && stops.length > 0
          ? [...stops, ...(tr.wishlist || [])]
          : tr.wishlist || [];
      const nextDays =
        targetDayIndex >= 0 && stops.length > 0
          ? (tr.days || []).map((d, idx) =>
              idx === targetDayIndex ? { ...d, stops: [...(d.stops || []), ...stops] } : d,
            )
          : tr.days || [];
      const nextTracks =
        tracks.length > 0 ? [...(tr.importedTracks || []), ...tracks] : tr.importedTracks || [];
      return {
        ...tr,
        wishlist: nextWishlist,
        days: nextDays,
        importedTracks: nextTracks,
      };
    });

    if (targetDayIndex >= 0 && stops.length > 0) {
      setActiveDayIndex(targetDayIndex);
    }

    const firstStop = stops[0];
    const firstTrackPt = tracks[0]?.points?.[0];
    if (firstStop && Number.isFinite(Number(firstStop.lat)) && Number.isFinite(Number(firstStop.lng))) {
      setFocusTarget({ lat: Number(firstStop.lat), lng: Number(firstStop.lng), zoom: 14 });
    } else if (Array.isArray(firstTrackPt) && firstTrackPt.length >= 2) {
      setFocusTarget({ lat: Number(firstTrackPt[0]), lng: Number(firstTrackPt[1]), zoom: 13 });
    }

    notify(t(lang, 'geoImport.success', { stops: stops.length, tracks: tracks.length }));
  };

  const handleRemoveImportedTrack = (trackId) => {
    updateActiveTrip((tr) => ({
      ...tr,
      importedTracks: (tr.importedTracks || []).filter((trk) => trk.id !== trackId),
    }));
  };

  const handleClearImportedTracks = () => {
    updateActiveTrip((tr) => ({
      ...tr,
      importedTracks: [],
    }));
  };

  const handleDuplicateTrip = () => {
    if (!activeTrip) return;
    const copy = JSON.parse(JSON.stringify(activeTrip));
    copy.id = `trip_${Date.now()}`;
    copy.title = `${activeTrip.title} (Copy)`;
    setAppState((prev) => ({
      ...prev,
      trips: [copy, ...prev.trips],
      activeTripId: copy.id,
    }));
  };

  const handleDeleteTrip = () => {
    if (appState.trips.length <= 1) {
      notify(t(lang, 'trip.cannotDeleteLast'));
      return;
    }
    if (!window.confirm(t(lang, 'trip.deleteConfirm', { name: activeTrip?.title }))) return;
    setAppState((prev) => {
      const remaining = prev.trips.filter((tr) => tr.id !== prev.activeTripId);
      return {
        ...prev,
        trips: remaining,
        activeTripId: remaining[0].id,
      };
    });
  };

  const handleImportJsonFile = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawText = String(reader.result || '');
      const extracted = extractTripsFromJsonText(rawText, file?.name || '');
      if (extracted?.mode === 'merge_trips') {
        mergeImportedTrips(extracted.trips);
        notify(t(lang, 'sync.importMerged', { n: extracted.trips.length }));
        return;
      }
      const imported = parseImportedBackupJson(rawText);
      if (!imported) {
        notify(t(lang, 'trip.restoreInvalid'));
        return;
      }
      setAppState((prev) => ({
        ...imported,
        customGourmet: mergeGourmetLists(imported.customGourmet, prev.customGourmet),
        savedGourmetIds: Array.from(
          new Set([...(imported.savedGourmetIds || []), ...(prev.savedGourmetIds || [])]),
        ),
        visitedGourmetIds: Array.from(
          new Set([...(imported.visitedGourmetIds || []), ...(prev.visitedGourmetIds || [])]),
        ),
      }));
      notify(t(lang, 'trip.restoreSuccess'));
    };
    reader.readAsText(file);
  };

  const handleImportMultipleFiles = async (files) => {
    const collected = [];
    for (const file of files) {
      const text = await file.text();
      const extracted = extractTripsFromJsonText(text, file.name);
      if (extracted?.mode === 'merge_trips') {
        collected.push(...extracted.trips);
      } else if (extracted?.mode === 'full_backup' && Array.isArray(extracted.data?.trips)) {
        collected.push(...extracted.data.trips);
      }
    }
    if (collected.length === 0) {
      notify(t(lang, 'trip.restoreInvalid'));
      return;
    }
    mergeImportedTrips(collected);
    setSyncOpen(false);
    notify(t(lang, 'sync.importMerged', { n: collected.length }));
  };

  // Itinerary Stop Actions
  const handleSaveStop = (targetDayIdx, stopObj) => {
    updateActiveTrip((tr) => {
      const days = tr.days.map((d, idx) => {
        const filtered = (d.stops || []).filter((s) => s.id !== stopObj.id);
        if (idx !== targetDayIdx) {
          return { ...d, stops: filtered };
        }
        const existsIdx = (d.stops || []).findIndex((s) => s.id === stopObj.id);
        if (existsIdx >= 0) {
          const updated = [...d.stops];
          updated[existsIdx] = stopObj;
          return { ...d, stops: updated };
        }
        return { ...d, stops: [...filtered, stopObj] };
      });
      return { ...tr, days };
    });
    setSelectedStopId(stopObj.id);
    setFocusTarget({ lat: stopObj.lat, lng: stopObj.lng, zoom: 14 });
    setStopModal({ open: false, dayIndex: 0, stop: null });
    setPickedCoords(null);
  };

  const handleMoveStop = (dayIdx, stopIdx, delta) => {
    updateActiveTrip((tr) => {
      const days = tr.days.map((d, idx) => {
        if (idx !== dayIdx) return d;
        const next = [...d.stops];
        const target = stopIdx + delta;
        if (target < 0 || target >= next.length) return d;
        const [item] = next.splice(stopIdx, 1);
        next.splice(target, 0, item);
        return { ...d, stops: next };
      });
      return { ...tr, days };
    });
  };

  const handleReorderStopByDrag = (dayIdx, fromIdx, toIdx) => {
    updateActiveTrip((tr) => {
      const days = tr.days.map((d, idx) => {
        if (idx !== dayIdx) return d;
        const next = [...d.stops];
        const [item] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, item);
        return { ...d, stops: next };
      });
      return { ...tr, days };
    });
  };

  const handleMoveStopByDrag = (fromDayIdx, fromStopIdx, toDayIdx, toStopIdx) => {
    if (fromDayIdx === toDayIdx) {
      handleReorderStopByDrag(fromDayIdx, fromStopIdx, toStopIdx);
      return;
    }
    updateActiveTrip((tr) => {
      const days = tr.days || [];
      if (!days[fromDayIdx] || !days[toDayIdx]) return tr;
      const sourceStops = [...(days[fromDayIdx].stops || [])];
      if (fromStopIdx < 0 || fromStopIdx >= sourceStops.length) return tr;
      const [moved] = sourceStops.splice(fromStopIdx, 1);
      const targetStops = [...(days[toDayIdx].stops || [])];
      const clampedIdx = Math.max(0, Math.min(targetStops.length, Number(toStopIdx) || 0));
      targetStops.splice(clampedIdx, 0, moved);
      return {
        ...tr,
        days: days.map((d, idx) => {
          if (idx === fromDayIdx) return { ...d, stops: sourceStops };
          if (idx === toDayIdx) return { ...d, stops: targetStops };
          return d;
        }),
      };
    });
  };

  const handleFetchDayRealRoutes = async (dayIndex) => {
    const targetDay = activeTrip?.days?.[dayIndex];
    if (!targetDay || (targetDay.stops || []).length < 2) return;
    setRoutingDayIdx(dayIndex);
    try {
      const { totalLegCount, fetchedCount, fallbackCount } = await fetchDayRealRoutes(
        targetDay.stops || [],
        null,
        {
          existingRoutesMap: realRoutesRef.current,
          forceRefresh: true,
          onLegResolved: (key, rec) => {
            setRealRoutesByLegKey((prev) => ({ ...prev, [key]: rec }));
          },
        },
      );
      if (totalLegCount === 0) {
        notify(t(lang, 'routing.noRoadLegs'));
      } else if (fetchedCount > 0) {
        notify(t(lang, 'routing.success', { n: fetchedCount }));
      } else if (fallbackCount > 0) {
        notify(t(lang, 'routing.fallbackToast'));
      }
    } finally {
      setRoutingDayIdx(null);
    }
  };

  const handleUpdateCustomGourmet = (updatedItem) => {
    if (!updatedItem?.id) return;
    setAppState((prev) => ({
      ...prev,
      customGourmet: (prev.customGourmet || []).map((item) =>
        item.id === updatedItem.id ? updatedItem : item,
      ),
    }));
  };

  const handleDeleteCustomGourmet = (id) => {
    if (!id) return;
    setAppState((prev) => ({
      ...prev,
      customGourmet: (prev.customGourmet || []).filter((item) => item.id !== id),
      savedGourmetIds: (prev.savedGourmetIds || []).filter((x) => x !== id),
      visitedGourmetIds: (prev.visitedGourmetIds || []).filter((x) => x !== id),
    }));
  };

  const handleDeleteStop = (dayIdx, stopId) => {
    updateActiveTrip((tr) => ({
      ...tr,
      days: tr.days.map((d, idx) =>
        idx === dayIdx ? { ...d, stops: d.stops.filter((s) => s.id !== stopId) } : d,
      ),
    }));
  };

  const handleAddGourmetToDay = (item, dayIdx) => {
    const name = pickLocalized(item.name, lang) || item.jpName;
    const dish = pickLocalized(item.mustOrder, lang);
    const stopObj = {
      id: `st_gm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name,
      category: item.category || 'food',
      time: '12:30',
      stayMin: 75,
      lat: Number(item.lat),
      lng: Number(item.lng),
      estJpy: Number(item.priceJpy) || 0,
      bookingCode: '',
      notes: `${item.area || ''}${dish ? ` · ${dish}` : ''}`,
      modeFromPrev: 'rail',
    };
    updateActiveTrip((tr) => ({
      ...tr,
      days: tr.days.map((d, idx) =>
        idx === dayIdx ? { ...d, stops: [...(d.stops || []), stopObj] } : d,
      ),
    }));
    setSelectedStopId(stopObj.id);
    setFocusTarget({ lat: stopObj.lat, lng: stopObj.lng, zoom: 15 });
    notify(t(lang, 'gourmet.addedToast', { name, day: dayIdx + 1 }));
  };

  // Snapshot Actions
  const handleCreateSnapshot = (label, auto = false) => {
    if (!activeTrip) return;
    const snap = createTripSnapshot(activeTrip, label, auto);
    updateActiveTrip((tr) => ({
      ...tr,
      snapshots: [snap, ...(tr.snapshots || [])],
    }));
    if (!auto) {
      notify(t(lang, 'snapshots.createdToast', { label: snap.label }));
    }
  };

  const handleRestoreSnapshot = (snapId) => {
    const target = (activeTrip?.snapshots || []).find((s) => s.id === snapId);
    if (!target) return;
    const backup = createTripSnapshot(activeTrip, `Auto-backup before ${target.label}`, true);
    updateActiveTrip((tr) => ({
      ...tr,
      ...JSON.parse(JSON.stringify(target.payload)),
      snapshots: [backup, ...(tr.snapshots || [])],
    }));
    notify(t(lang, 'snapshots.restoredToast', { label: target.label }));
  };

  // Digital Travel Passport Stats & Stamp Actions
  const passportStats = useMemo(
    () => computePassportStats(appState.trips || [], appState.userProfile || {}),
    [appState.trips, appState.userProfile],
  );

  const activeTripStampedStopIds = useMemo(
    () => (activeTrip?.stamps || []).map((st) => st.sourceStopId).filter(Boolean),
    [activeTrip?.stamps],
  );

  const handleSaveStamp = (targetTripId, stampObj) => {
    const tid = targetTripId || activeTrip?.id;
    if (!tid || !stampObj) return;
    setAppState((prev) => ({
      ...prev,
      trips: (prev.trips || []).map((tr) => {
        if (tr.id !== tid) return tr;
        const curr = Array.isArray(tr.stamps) ? tr.stamps : [];
        const exists = curr.some((s) => s.id === stampObj.id);
        return {
          ...tr,
          stamps: exists ? curr.map((s) => (s.id === stampObj.id ? stampObj : s)) : [stampObj, ...curr],
        };
      }),
    }));
  };

  const handleBatchAddStamps = (targetTripId, newStamps = []) => {
    const tid = targetTripId || activeTrip?.id;
    if (!tid || !Array.isArray(newStamps) || newStamps.length === 0) return;
    setAppState((prev) => ({
      ...prev,
      trips: (prev.trips || []).map((tr) => {
        if (tr.id !== tid) return tr;
        const curr = Array.isArray(tr.stamps) ? tr.stamps : [];
        return { ...tr, stamps: [...newStamps, ...curr] };
      }),
    }));
  };

  const handleDeleteStamp = (targetTripId, stampId) => {
    const tid = targetTripId || activeTrip?.id;
    if (!tid || !stampId) return;
    const trFound = (appState.trips || []).find((tr) => tr.id === tid);
    const stFound = (trFound?.stamps || []).find((s) => s.id === stampId);
    if (stFound?.photoMediaIds?.length) {
      stFound.photoMediaIds.forEach((mid) => deleteMediaBlob(mid));
    }
    setAppState((prev) => ({
      ...prev,
      trips: (prev.trips || []).map((tr) =>
        tr.id === tid ? { ...tr, stamps: (tr.stamps || []).filter((s) => s.id !== stampId) } : tr,
      ),
    }));
  };

  const handleStampStopFromItinerary = (dayIdx, stop) => {
    if (!activeTrip || !stop) return;
    const already = (activeTrip.stamps || []).find((s) => s.sourceStopId === stop.id);
    if (already) {
      setActiveTab('passport');
      setMobileView('panel');
      notify(t(lang, 'passport.alreadyStampedToast', { title: stop.name }));
      return;
    }
    const dayObj = activeTrip.days?.[dayIdx];
    const baseDate = activeTrip.startDate || new Date().toISOString().slice(0, 10);
    let stampDate = dayObj?.date || baseDate;
    if (!dayObj?.date && activeTrip.startDate) {
      const d = new Date(`${String(activeTrip.startDate).slice(0, 10)}T00:00:00Z`);
      if (!Number.isNaN(d.getTime())) {
        d.setUTCDate(d.getUTCDate() + Number(dayIdx || 0));
        stampDate = d.toISOString().slice(0, 10);
      }
    }
    const newStamp = createStampRecord({
      title: stop.name,
      category: stop.category,
      country: activeTrip.country || 'JP',
      city: activeTrip.region || '',
      date: stampDate,
      lat: stop.lat,
      lng: stop.lng,
      note: stop.highlights || '',
      sourceStopId: stop.id,
      gpsVerified: false,
    });
    handleSaveStamp(activeTrip.id, newStamp);
    notify(t(lang, 'passport.stampSavedToast', { title: newStamp.title }));
  };

  const handleMergePhotoTripsIntoActive = (discoveredTrips = []) => {
    if (!activeTrip || !Array.isArray(discoveredTrips) || discoveredTrips.length === 0) return;
    const newStamps = [];
    const newFootprints = [];
    const existingKeys = new Set(
      (activeTrip.stamps || []).map((s) => `${String(s.title || '').trim().toLowerCase()}|${s.date || ''}`),
    );

    discoveredTrips.forEach((dtr) => {
      (dtr.spots || []).forEach((sp) => {
        const draft = sp.stampDraft ? createStampRecord(sp.stampDraft) : null;
        if (draft) {
          const fp = `${draft.title.toLowerCase()}|${draft.date}`;
          if (!existingKeys.has(fp)) {
            existingKeys.add(fp);
            newStamps.push(draft);
          }
        }
      });
      (dtr.photos || []).forEach((ph) => {
        if (Number.isFinite(Number(ph.lat)) && Number.isFinite(Number(ph.lng))) {
          newFootprints.push({
            id: ph.id,
            name: ph.name || 'Photo',
            lat: ph.lat,
            lng: ph.lng,
            takenAt: ph.takenAt || null,
            direction: ph.direction ?? null,
            dayIndex: null,
            mediaId: ph.mediaId || null,
            inferredLocation: Boolean(ph.inferredLocation),
          });
        }
      });
    });

    updateActiveTrip((tr) => ({
      ...tr,
      stamps: [...newStamps, ...(tr.stamps || [])],
      photoFootprints: [...(tr.photoFootprints || []), ...newFootprints],
    }));
    setActiveTab('passport');
    setMobileView('panel');
    notify(t(lang, 'photoDiscovery.mergedToast', { stamps: newStamps.length, photos: newFootprints.length }));
  };

  const handleCreateDiscoveredTrips = (discoveredTrips = []) => {
    if (!Array.isArray(discoveredTrips) || discoveredTrips.length === 0) return;
    const createdTrips = discoveredTrips.map((dtr, idx) => {
      const tripId = `trip_photo_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
      const spotsByDate = new Map();
      (dtr.spots || []).forEach((sp) => {
        const dt = sp.date || dtr.startDate;
        if (!spotsByDate.has(dt)) spotsByDate.set(dt, []);
        spotsByDate.get(dt).push(sp);
      });
      const sortedDates = Array.from(spotsByDate.keys()).sort();
      const days = (sortedDates.length ? sortedDates : [dtr.startDate]).map((dt, dIdx) => {
        const daySpots = spotsByDate.get(dt) || [];
        return {
          id: `day_${tripId}_${dIdx + 1}`,
          date: dt,
          title: `Day ${dIdx + 1} · ${dtr.region || dtr.country}`,
          stops: daySpots.map((sp, sIdx) => ({
            id: `st_${tripId}_${dIdx}_${sIdx}`,
            name: sp.title,
            category: 'sight',
            lat: sp.lat,
            lng: sp.lng,
            time: sp.takenAt ? String(sp.takenAt).slice(11, 16) : '10:00',
            modeFromPrev: 'walk',
            highlights: sp.inferredCount > 0 ? `📷 ${sp.photoCount}` : `📷 ${sp.photoCount}`,
            notes: '',
            booked: false,
          })),
        };
      });

      const stamps = (dtr.spots || []).map((sp) =>
        createStampRecord({
          ...(sp.stampDraft || {}),
          title: sp.title,
          country: sp.country || dtr.country,
          city: sp.city || dtr.region,
          date: sp.date || dtr.startDate,
          lat: sp.lat,
          lng: sp.lng,
          photoMediaIds: (sp.mediaIds || []).slice(0, 6),
        }),
      );

      const photoFootprints = (dtr.photos || [])
        .filter((ph) => Number.isFinite(Number(ph.lat)) && Number.isFinite(Number(ph.lng)))
        .map((ph) => ({
          id: ph.id,
          name: ph.name || 'Photo',
          lat: ph.lat,
          lng: ph.lng,
          takenAt: ph.takenAt || null,
          direction: ph.direction ?? null,
          dayIndex: Math.max(0, sortedDates.indexOf(String(ph.takenAt || '').slice(0, 10))),
          mediaId: ph.mediaId || null,
          inferredLocation: Boolean(ph.inferredLocation),
        }));

      return {
        id: tripId,
        title: dtr.title || `${dtr.region || dtr.country} ${dtr.startDate?.slice(0, 7) || ''}`.trim(),
        country: dtr.country || 'JP',
        region: dtr.region || dtr.country || '',
        defaultCurrency: getDefaultCurrencyForCountry(dtr.country || 'JP'),
        startDate: dtr.startDate || new Date().toISOString().slice(0, 10),
        budgetHkd: 15000,
        members: ['Me'],
        flights: [],
        accommodations: [],
        days,
        wishlist: [],
        importedTracks: [],
        photoFootprints,
        expenses: [],
        packing: [],
        stamps,
        snapshots: [],
      };
    });

    setAppState((prev) => ({
      ...prev,
      trips: [...createdTrips, ...(prev.trips || [])],
      activeTripId: createdTrips[0].id,
    }));
    setActiveDayIndex(-1);
    setActiveTab('passport');
    setMobileView('panel');
    notify(t(lang, 'photoDiscovery.createdToast', { n: createdTrips.length }));
  };

  const handlePruneOrphanMedia = async () => {
    const keepIds = new Set();
    (appState.trips || []).forEach((tr) => {
      (tr.stamps || []).forEach((st) => {
        (st.photoMediaIds || []).forEach((id) => keepIds.add(id));
      });
      (tr.photoFootprints || []).forEach((pf) => {
        if (pf?.mediaId) keepIds.add(pf.mediaId);
      });
      (tr.flights || []).forEach((fl) => {
        if (fl?.boardingPassMediaId) keepIds.add(fl.boardingPassMediaId);
      });
      (tr.expenses || []).forEach((ex) => {
        if (ex?.receiptMediaId) keepIds.add(ex.receiptMediaId);
      });
    });
    const removed = await pruneOrphanMediaBlobs(keepIds);
    notify(
      removed > 0
        ? t(lang, 'passport.pruneDoneToast', { n: removed })
        : t(lang, 'passport.pruneNoneToast'),
    );
  };

  return (
    <ErrorBoundary>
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
                onOpenEditStop={(dIdx, stop) => setStopModal({ open: true, dayIndex: dIdx, stop })}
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
                    wishlist: [stop, ...(tr.wishlist || [])],
                  }))
                }
                onAssignWishlistToDay={(wlId, targetIdx) =>
                  updateActiveTrip((tr) => {
                    const found = (tr.wishlist || []).find((w) => w.id === wlId);
                    if (!found) return tr;
                    return {
                      ...tr,
                      wishlist: tr.wishlist.filter((w) => w.id !== wlId),
                      days: tr.days.map((d, idx) =>
                        idx === targetIdx ? { ...d, stops: [...d.stops, found] } : d,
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
                    setFocusTarget({ lat: Number(firstPt[0]), lng: Number(firstPt[1]), zoom: 13 });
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
                  setFocusTarget({ lat: item.lat, lng: item.lng, zoom: 16 });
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
                      savedGourmetIds: [...new Set([...(prev.savedGourmetIds || []), ...batch.map((x) => x.id)])],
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
                      { id: `tpl_${Date.now()}`, items: JSON.parse(JSON.stringify(items)) },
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
                  activeTrip?.defaultCurrency || getDefaultCurrencyForCountry(activeTrip?.country || 'JP')
                }
                fxState={fxState}
                effectiveRates={effectiveRates}
                customJpyPerHkd={appState.customJpyPerHkd}
                onSetCustomJpyRate={(val) =>
                  setAppState((prev) => ({ ...prev, customJpyPerHkd: val }))
                }
                onRefreshFx={() => fetchLiveFxFromHkd(true).then(setFxState)}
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
                            stamps: merged.nextStamps,
                            photoFootprints: merged.nextFootprints,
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
                  deleteTripMediaBlobs(activeTrip.id, 'photo_footprint');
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
          </section>

          <section
            className={`map-pane ${panelExpanded ? 'hidden-desktop' : ''} ${mobileView === 'panel' ? 'hidden-mobile' : ''}`}
          >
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
              isVisible={!panelExpanded && (mobileView === 'map' || typeof window === 'undefined' || window.innerWidth > 820)}
            />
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
            if (photo.mediaId) deleteMediaBlob(photo.mediaId);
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

        <ChangelogModal
          lang={lang}
          isOpen={changelogOpen}
          onClose={() => setChangelogOpen(false)}
        />

        <TripFormModal
          lang={lang}
          isOpen={tripModal.open}
          initialTrip={tripModal.mode === 'edit' ? activeTrip : null}
          onClose={() => setTripModal({ open: false, mode: 'new' })}
          onSave={handleSaveTripForm}
        />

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
            setStopModal({ open: false, dayIndex: 0, stop: null });
            setPickedCoords(null);
          }}
          onSave={handleSaveStop}
        />

        <PrivateSyncModal
          lang={lang}
          isOpen={syncOpen}
          appState={appState}
          onClose={() => setSyncOpen(false)}
          onApplyPullResult={(res) => {
            if (res.mode === 'full_state' && res.state) {
              setAppState((prev) => ({
                ...prev,
                ...res.state,
                customGourmet: mergeGourmetLists(
                  mergeGourmetLists(res.customGourmet || [], res.state.customGourmet || []),
                  prev.customGourmet || [],
                ),
                savedGourmetIds: Array.from(
                  new Set([
                    ...(res.savedGourmetIds || []),
                    ...(res.state.savedGourmetIds || []),
                    ...(prev.savedGourmetIds || []),
                  ]),
                ),
                visitedGourmetIds: Array.from(
                  new Set([
                    ...(res.visitedGourmetIds || []),
                    ...(res.state.visitedGourmetIds || []),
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
          }}
          onImportMultipleFiles={handleImportMultipleFiles}
          onNotify={notify}
        />

        <GeoImportModal
          lang={lang}
          isOpen={geoImportOpen}
          days={activeTrip?.days || []}
          onClose={() => setGeoImportOpen(false)}
          onConfirmImport={handleImportGeoData}
        />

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

        {toast && <div className="toast-pill">{toast}</div>}

        {pwaNeedRefresh && (
          <div id="pwa-update-toast" className="pwa-update-toast no-print" role="status">
            <span>{t(lang, 'pwa.updateTitle')}</span>
            <div className="pwa-update-actions">
              <button
                type="button"
                className="pwa-update-btn"
                onClick={() => updateSwRef.current?.(true)}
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
                window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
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
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>
                    {sharedTripPreview.title}
                  </div>
                  <div className="pill-row">
                    <span className="tag tag-blue num">
                      {(sharedTripPreview.days || []).length}D
                    </span>
                    <span className="tag num">
                      {(sharedTripPreview.days || []).reduce((acc, d) => acc + (d.stops?.length || 0), 0)}{' '}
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
                        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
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
                        };
                        setAppState((prev) => ({
                          ...prev,
                          trips: [newTrip, ...prev.trips],
                          activeTripId: newTrip.id,
                        }));
                        setActiveDayIndex(-1);
                        setSharedTripPreview(null);
                        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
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
    </ErrorBoundary>
  );
}
