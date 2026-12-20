import { createSeedTrips } from '../data/seedTrips';
import { loadStateFromIdb, requestPersistentStorage, saveStateToIdb } from './db';
import { normalizeLang } from './i18n';

export const STORAGE_KEY = 'jp_travel_pro_state_v1';
const SAVED_AT_KEY = 'jp_travel_pro_saved_at_v1';

export function buildDefaultState() {
  const trips = createSeedTrips();
  return {
    version: 1,
    lang: 'zh-HK',
    baseCurrency: 'HKD',
    customJpyPerHkd: '',
    trips,
    activeTripId: trips[0].id,
    customGourmet: [],
    savedGourmetIds: ['gm_tyo_2', 'gm_tyo_8', 'gm_tyo_10', 'gm_kyo_2'],
    visitedGourmetIds: ['gm_tyo_3'],
    packingTemplates: [],
  };
}

function normalizeLoadedState(parsed) {
  if (!parsed || !Array.isArray(parsed.trips) || parsed.trips.length === 0) {
    return null;
  }
  const activeExists = parsed.trips.some((tr) => tr.id === parsed.activeTripId);
  return {
    ...buildDefaultState(),
    ...parsed,
    lang: normalizeLang(parsed.lang),
    baseCurrency: parsed.baseCurrency || 'HKD',
    activeTripId: activeExists ? parsed.activeTripId : parsed.trips[0].id,
    customGourmet: Array.isArray(parsed.customGourmet) ? parsed.customGourmet : [],
    savedGourmetIds: Array.isArray(parsed.savedGourmetIds) ? parsed.savedGourmetIds : [],
    visitedGourmetIds: Array.isArray(parsed.visitedGourmetIds) ? parsed.visitedGourmetIds : [],
    packingTemplates: Array.isArray(parsed.packingTemplates) ? parsed.packingTemplates : [],
  };
}

export function loadAppState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw);
    return normalizeLoadedState(parsed) || buildDefaultState();
  } catch {
    return buildDefaultState();
  }
}

export function saveAppState(state) {
  const now = Date.now();
  // Fire-and-forget write to IndexedDB (bypasses ~5MB localStorage quota limit)
  saveStateToIdb(state, now);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(SAVED_AT_KEY, String(now));
  } catch {
    // Ignore localStorage quota errors gracefully; IndexedDB keeps the full copy
  }
}

export async function hydrateAppStateFromIdb() {
  requestPersistentStorage();
  const idbRec = await loadStateFromIdb();
  if (!idbRec?.value) return null;

  let localTs = 0;
  try {
    localTs = Number(localStorage.getItem(SAVED_AT_KEY) || 0);
  } catch {
    localTs = 0;
  }

  if (idbRec.updatedAt > localTs) {
    return normalizeLoadedState(idbRec.value);
  }
  return null;
}

export function exportStateAsJson(state) {
  const payload = {
    app: 'JP Travel Pro',
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jp-travel-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedBackupJson(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    const data = parsed?.data && Array.isArray(parsed.data.trips) ? parsed.data : parsed;
    if (!data || !Array.isArray(data.trips) || data.trips.length === 0) {
      return null;
    }
    return {
      ...buildDefaultState(),
      ...data,
      lang: normalizeLang(data.lang),
      activeTripId: data.trips.some((t) => t.id === data.activeTripId)
        ? data.activeTripId
        : data.trips[0].id,
    };
  } catch {
    return null;
  }
}
