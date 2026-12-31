import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { MapFocusTarget } from '../components/map/mapTypes';
import type {
  ActiveTabId,
  AppState,
  GourmetItem,
  ImportedTrack,
  LangCode,
  MobileViewMode,
  PhotoFootprint,
  Stop,
  Trip,
} from '../types/travel';
import { deleteMediaBlob, pruneOrphanMediaBlobs } from '../utils/db';
import { pickLocalized, t } from '../utils/i18n';
import { generateSmartPackingList } from '../utils/packingEngine';
import { createStampRecord, type AnyStamp } from '../utils/passportEngine';
import type { DiscoveredTrip } from '../utils/photoFootprints';
import { createTripSnapshot } from '../utils/snapshots';
import { mergeGourmetLists, parseImportedBackupJson } from '../utils/storage';
import { extractTripsFromJsonText, getDefaultCurrencyForCountry } from '../utils/tripImporter';

export interface TripFormPayload {
  title: string;
  country?: string;
  defaultCurrency?: string;
  region: string;
  startDate: string;
  budgetHkd: number;
  members: string[];
  daysCount: number;
}

export interface GeoImportPayload {
  stops?: Stop[];
  tracks?: ImportedTrack[];
  targetDayIndex?: number;
}

export interface UseTripActionsParams {
  appState: AppState;
  setAppState: Dispatch<SetStateAction<AppState>>;
  activeTrip: Trip | undefined;
  lang: LangCode;
  notify: (msg: string) => void;
  updateActiveTrip: (updater: (tr: Trip) => Trip) => void;
  tripModalMode: 'new' | 'edit';
  closeTripModal: () => void;
  closeStopModal: () => void;
  closeSyncModal: () => void;
  setActiveDayIndex: Dispatch<SetStateAction<number>>;
  setActiveTab: Dispatch<SetStateAction<ActiveTabId>>;
  setMobileView: Dispatch<SetStateAction<MobileViewMode>>;
  setSelectedStopId: Dispatch<SetStateAction<string>>;
  setFocusTarget: Dispatch<SetStateAction<MapFocusTarget | null>>;
  clearPickedCoords: () => void;
}

export function useTripActions({
  appState,
  setAppState,
  activeTrip,
  lang,
  notify,
  updateActiveTrip,
  tripModalMode,
  closeTripModal,
  closeStopModal,
  closeSyncModal,
  setActiveDayIndex,
  setActiveTab,
  setMobileView,
  setSelectedStopId,
  setFocusTarget,
  clearPickedCoords,
}: UseTripActionsParams) {
  const handleSaveTripForm = useCallback(
    (payload: TripFormPayload) => {
      if (tripModalMode === 'edit' && activeTrip) {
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
        const newTrip: Trip = {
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
      closeTripModal();
    },
    [tripModalMode, activeTrip, updateActiveTrip, setAppState, setActiveDayIndex, closeTripModal],
  );

  const mergeImportedTrips = useCallback(
    (incomingTrips: Trip[]) => {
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
    },
    [setAppState, setActiveDayIndex],
  );

  const handleImportGeoData = useCallback(
    ({ stops = [], tracks = [], targetDayIndex = -1 }: GeoImportPayload) => {
      updateActiveTrip((tr) => {
        const nextWishlist =
          targetDayIndex === -1 && stops.length > 0
            ? [
                ...stops.map((s) => ({
                  ...s,
                  name: typeof s.name === 'string' ? s.name : pickLocalized(s.name, lang),
                })),
                ...(tr.wishlist || []),
              ]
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
      if (
        firstStop &&
        Number.isFinite(Number(firstStop.lat)) &&
        Number.isFinite(Number(firstStop.lng))
      ) {
        setFocusTarget({ lat: Number(firstStop.lat), lng: Number(firstStop.lng), zoom: 14 });
      } else if (Array.isArray(firstTrackPt) && firstTrackPt.length >= 2) {
        setFocusTarget({ lat: Number(firstTrackPt[0]), lng: Number(firstTrackPt[1]), zoom: 13 });
      }

      notify(t(lang, 'geoImport.success', { stops: stops.length, tracks: tracks.length }));
    },
    [updateActiveTrip, setActiveDayIndex, setFocusTarget, notify, lang],
  );

  const handleRemoveImportedTrack = useCallback(
    (trackId: string) => {
      updateActiveTrip((tr) => ({
        ...tr,
        importedTracks: (tr.importedTracks || []).filter((trk) => trk.id !== trackId),
      }));
    },
    [updateActiveTrip],
  );

  const handleClearImportedTracks = useCallback(() => {
    updateActiveTrip((tr) => ({
      ...tr,
      importedTracks: [],
    }));
  }, [updateActiveTrip]);

  const handleDuplicateTrip = useCallback(() => {
    if (!activeTrip) return;
    const copy = JSON.parse(JSON.stringify(activeTrip)) as Trip;
    copy.id = `trip_${Date.now()}`;
    copy.title = `${activeTrip.title} (Copy)`;
    setAppState((prev) => ({
      ...prev,
      trips: [copy, ...prev.trips],
      activeTripId: copy.id,
    }));
  }, [activeTrip, setAppState]);

  const handleDeleteTrip = useCallback(() => {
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
  }, [appState.trips.length, activeTrip?.title, lang, notify, setAppState]);

  const handleImportJsonFile = useCallback(
    (file: File) => {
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
    },
    [lang, mergeImportedTrips, notify, setAppState],
  );

  const handleImportMultipleFiles = useCallback(
    async (files: FileList | File[]) => {
      const collected: Trip[] = [];
      for (const file of Array.from(files)) {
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
      closeSyncModal();
      notify(t(lang, 'sync.importMerged', { n: collected.length }));
    },
    [closeSyncModal, lang, mergeImportedTrips, notify],
  );

  const handleSaveStop = useCallback(
    (targetDayIdx: number, stopObj: Stop) => {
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
      if (Number.isFinite(Number(stopObj.lat)) && Number.isFinite(Number(stopObj.lng))) {
        setFocusTarget({ lat: Number(stopObj.lat), lng: Number(stopObj.lng), zoom: 14 });
      }
      closeStopModal();
      clearPickedCoords();
    },
    [updateActiveTrip, setSelectedStopId, setFocusTarget, closeStopModal, clearPickedCoords],
  );

  const handleMoveStop = useCallback(
    (dayIdx: number, stopIdx: number, delta: number) => {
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
    },
    [updateActiveTrip],
  );

  const handleReorderStopByDrag = useCallback(
    (dayIdx: number, fromIdx: number, toIdx: number) => {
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
    },
    [updateActiveTrip],
  );

  const handleMoveStopByDrag = useCallback(
    (fromDayIdx: number, fromStopIdx: number, toDayIdx: number, toStopIdx: number) => {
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
    },
    [handleReorderStopByDrag, updateActiveTrip],
  );

  const handleUpdateCustomGourmet = useCallback(
    (updatedItem: GourmetItem) => {
      if (!updatedItem?.id) return;
      setAppState((prev) => ({
        ...prev,
        customGourmet: (prev.customGourmet || []).map((item) =>
          item.id === updatedItem.id ? updatedItem : item,
        ),
      }));
    },
    [setAppState],
  );

  const handleDeleteCustomGourmet = useCallback(
    (id: string) => {
      if (!id) return;
      setAppState((prev) => ({
        ...prev,
        customGourmet: (prev.customGourmet || []).filter((item) => item.id !== id),
        savedGourmetIds: (prev.savedGourmetIds || []).filter((x) => x !== id),
        visitedGourmetIds: (prev.visitedGourmetIds || []).filter((x) => x !== id),
      }));
    },
    [setAppState],
  );

  const handleDeleteStop = useCallback(
    (dayIdx: number, stopId: string) => {
      updateActiveTrip((tr) => ({
        ...tr,
        days: tr.days.map((d, idx) =>
          idx === dayIdx ? { ...d, stops: d.stops.filter((s) => s.id !== stopId) } : d,
        ),
      }));
    },
    [updateActiveTrip],
  );

  const handleAddGourmetToDay = useCallback(
    (item: GourmetItem & { category?: string }, dayIdx: number) => {
      const name = pickLocalized(item.name, lang) || item.jpName || '';
      const dish = pickLocalized(item.mustOrder, lang);
      const stopObj: Stop = {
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
      setFocusTarget({ lat: Number(stopObj.lat), lng: Number(stopObj.lng), zoom: 15 });
      notify(t(lang, 'gourmet.addedToast', { name, day: dayIdx + 1 }));
    },
    [lang, notify, setFocusTarget, setSelectedStopId, updateActiveTrip],
  );

  const handleCreateSnapshot = useCallback(
    (label: string, auto = false) => {
      if (!activeTrip) return;
      const snap = createTripSnapshot(activeTrip, label, auto);
      updateActiveTrip((tr) => ({
        ...tr,
        snapshots: [snap, ...(tr.snapshots || [])],
      }));
      if (!auto) {
        notify(t(lang, 'snapshots.createdToast', { label: snap.label }));
      }
    },
    [activeTrip, lang, notify, updateActiveTrip],
  );

  const handleRestoreSnapshot = useCallback(
    (snapId: string) => {
      if (!activeTrip) return;
      const target = (activeTrip.snapshots || []).find((s) => s.id === snapId);
      if (!target) return;
      const backup = createTripSnapshot(activeTrip, `Auto-backup before ${target.label}`, true);
      updateActiveTrip((tr) => ({
        ...tr,
        ...(JSON.parse(JSON.stringify(target.payload)) as Partial<Trip>),
        snapshots: [backup, ...(tr.snapshots || [])],
      }));
      notify(t(lang, 'snapshots.restoredToast', { label: target.label }));
    },
    [activeTrip, lang, notify, updateActiveTrip],
  );

  const handleSaveStamp = useCallback(
    (targetTripId: string, stampObj: AnyStamp) => {
      const tid = targetTripId || activeTrip?.id;
      if (!tid || !stampObj) return;
      setAppState((prev) => ({
        ...prev,
        trips: (prev.trips || []).map((tr) => {
          if (tr.id !== tid) return tr;
          const curr = (Array.isArray(tr.stamps) ? tr.stamps : []) as AnyStamp[];
          const exists = curr.some((s) => s.id === stampObj.id);
          return {
            ...tr,
            stamps: (exists
              ? curr.map((s) => (s.id === stampObj.id ? stampObj : s))
              : [stampObj, ...curr]) as Trip['stamps'],
          };
        }),
      }));
    },
    [activeTrip?.id, setAppState],
  );

  const handleBatchAddStamps = useCallback(
    (targetTripId: string, newStamps: AnyStamp[] = []) => {
      const tid = targetTripId || activeTrip?.id;
      if (!tid || !Array.isArray(newStamps) || newStamps.length === 0) return;
      setAppState((prev) => ({
        ...prev,
        trips: (prev.trips || []).map((tr) => {
          if (tr.id !== tid) return tr;
          const curr = (Array.isArray(tr.stamps) ? tr.stamps : []) as AnyStamp[];
          return { ...tr, stamps: [...newStamps, ...curr] as Trip['stamps'] };
        }),
      }));
    },
    [activeTrip?.id, setAppState],
  );

  const handleDeleteStamp = useCallback(
    (targetTripId: string, stampId: string) => {
      const tid = targetTripId || activeTrip?.id;
      if (!tid || !stampId) return;
      const trFound = (appState.trips || []).find((tr) => tr.id === tid);
      const stFound = (trFound?.stamps || []).find((s) => s.id === stampId) as
        | (AnyStamp & { photoMediaIds?: string[] })
        | undefined;
      if (stFound?.photoMediaIds?.length) {
        stFound.photoMediaIds.forEach((mid) => {
          void deleteMediaBlob(mid);
        });
      }
      setAppState((prev) => ({
        ...prev,
        trips: (prev.trips || []).map((tr) =>
          tr.id === tid
            ? { ...tr, stamps: (tr.stamps || []).filter((s) => s.id !== stampId) }
            : tr,
        ),
      }));
    },
    [activeTrip?.id, appState.trips, setAppState],
  );

  const handleStampStopFromItinerary = useCallback(
    (dayIdx: number, stop: Stop) => {
      if (!activeTrip || !stop) return;
      const stopName = pickLocalized(stop.name, lang);
      const already = (activeTrip.stamps || []).find(
        (s) => (s as AnyStamp).sourceStopId === stop.id || s.stopId === stop.id,
      );
      if (already) {
        setActiveTab('passport');
        setMobileView('panel');
        notify(t(lang, 'passport.alreadyStampedToast', { title: stopName }));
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
        title: stopName,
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
    },
    [activeTrip, handleSaveStamp, lang, notify, setActiveTab, setMobileView],
  );

  const handleMergePhotoTripsIntoActive = useCallback(
    (discoveredTrips: DiscoveredTrip[] = []) => {
      if (!activeTrip || !Array.isArray(discoveredTrips) || discoveredTrips.length === 0) return;
      const newStamps: AnyStamp[] = [];
      const newFootprints: PhotoFootprint[] = [];
      const existingKeys = new Set(
        (activeTrip.stamps || []).map(
          (s) => `${String(s.title || '').trim().toLowerCase()}|${s.date || ''}`,
        ),
      );

      discoveredTrips.forEach((dtr) => {
        (dtr.spots || []).forEach((sp) => {
          const draft = sp.stampDraft
            ? createStampRecord({
                title: sp.stampDraft.title,
                subtitle: sp.stampDraft.subtitle,
                city: sp.stampDraft.city,
                country: sp.stampDraft.country,
                date: sp.stampDraft.date,
                shape: sp.stampDraft.shape,
                inkColor: sp.stampDraft.inkColor,
                iconId: sp.stampDraft.iconId,
                lat: sp.stampDraft.lat,
                lng: sp.stampDraft.lng,
                note: sp.stampDraft.note,
                gpsVerified: sp.stampDraft.gpsVerified,
                photoMediaIds: sp.stampDraft.photoMediaIds,
                sourceStopId: sp.stampDraft.sourceStopId,
              })
            : null;
          if (draft) {
            const fp = `${draft.title.toLowerCase()}|${draft.date}`;
            if (!existingKeys.has(fp)) {
              existingKeys.add(fp);
              newStamps.push(draft);
            }
          }
        });
        (dtr.photos || []).forEach((ph, pIdx) => {
          if (Number.isFinite(Number(ph.lat)) && Number.isFinite(Number(ph.lng))) {
            newFootprints.push({
              id: ph.id || `pf_${Date.now()}_${pIdx}`,
              name: ph.name || 'Photo',
              lat: Number(ph.lat),
              lng: Number(ph.lng),
              takenAt: ph.takenAt || undefined,
              direction: ph.direction ?? null,
              dayIndex: null,
              mediaId: ph.mediaId || undefined,
              inferredLocation: Boolean(ph.inferredLocation),
            });
          }
        });
      });

      updateActiveTrip((tr) => ({
        ...tr,
        stamps: [...newStamps, ...(tr.stamps || [])] as Trip['stamps'],
        photoFootprints: [...(tr.photoFootprints || []), ...newFootprints],
      }));
      setActiveTab('passport');
      setMobileView('panel');
      notify(
        t(lang, 'photoDiscovery.mergedToast', {
          stamps: newStamps.length,
          photos: newFootprints.length,
        }),
      );
    },
    [activeTrip, lang, notify, setActiveTab, setMobileView, updateActiveTrip],
  );

  const handleCreateDiscoveredTrips = useCallback(
    (discoveredTrips: DiscoveredTrip[] = []) => {
      if (!Array.isArray(discoveredTrips) || discoveredTrips.length === 0) return;
      const createdTrips: Trip[] = discoveredTrips.map((dtr, idx) => {
        const tripId = `trip_photo_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
        const spotsByDate = new Map<string, DiscoveredTrip['spots']>();
        (dtr.spots || []).forEach((sp) => {
          const dt = sp.date || dtr.startDate;
          const bucket = spotsByDate.get(dt) || [];
          bucket.push(sp);
          spotsByDate.set(dt, bucket);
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
              highlights: `📷 ${sp.photoCount}`,
              notes: '',
              booked: false,
            })),
          };
        });

        const stamps = (dtr.spots || []).map((sp) =>
          createStampRecord({
            shape: sp.stampDraft?.shape,
            inkColor: sp.stampDraft?.inkColor,
            iconId: sp.stampDraft?.iconId,
            subtitle: sp.stampDraft?.subtitle,
            note: sp.stampDraft?.note,
            gpsVerified: sp.stampDraft?.gpsVerified,
            title: sp.title,
            country: sp.country || dtr.country,
            city: sp.city || dtr.region,
            date: sp.date || dtr.startDate,
            lat: sp.lat,
            lng: sp.lng,
            photoMediaIds: (sp.mediaIds || []).slice(0, 6),
          }),
        );

        const photoFootprints: PhotoFootprint[] = (dtr.photos || [])
          .filter((ph) => Number.isFinite(Number(ph.lat)) && Number.isFinite(Number(ph.lng)))
          .map((ph, pIdx) => ({
            id: ph.id || `pf_${tripId}_${pIdx}`,
            name: ph.name || 'Photo',
            lat: Number(ph.lat),
            lng: Number(ph.lng),
            takenAt: ph.takenAt || undefined,
            direction: ph.direction ?? null,
            dayIndex: Math.max(0, sortedDates.indexOf(String(ph.takenAt || '').slice(0, 10))),
            mediaId: ph.mediaId || undefined,
            inferredLocation: Boolean(ph.inferredLocation),
          }));

        return {
          id: tripId,
          title:
            dtr.title || `${dtr.region || dtr.country} ${dtr.startDate?.slice(0, 7) || ''}`.trim(),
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
          stamps: stamps as unknown as Trip['stamps'],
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
    },
    [lang, notify, setActiveDayIndex, setActiveTab, setAppState, setMobileView],
  );

  const handlePruneOrphanMedia = useCallback(async () => {
    const keepIds = new Set<string>();
    (appState.trips || []).forEach((tr) => {
      (tr.stamps || []).forEach((st) => {
        const mediaIds = (st as AnyStamp & { photoMediaIds?: string[] }).photoMediaIds;
        (mediaIds || []).forEach((id) => keepIds.add(id));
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
  }, [appState.trips, lang, notify]);

  return {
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
    handleReorderStopByDrag,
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
  };
}
