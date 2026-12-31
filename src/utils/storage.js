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
    userProfile: {
      homePassports: [],
      homeCountry: '',
      includeHomeInStats: false,
      visitedCountriesManual: [],
      insurance: {
        provider: '',
        hotline: '',
        policyNo: '',
        medicalNote: '',
      },
    },
    trips,
    activeTripId: trips[0].id,
    customGourmet: [],
    savedGourmetIds: [],
    visitedGourmetIds: [],
    packingTemplates: [],
  };
}

export function mergeGourmetLists(primary = [], secondary = []) {
  const result = [];
  const seenIds = new Set();
  const seenFingerprints = new Set();

  const addItem = (item) => {
    if (!item || typeof item !== 'object') return;
    const id = item.id ? String(item.id) : '';
    const rawName =
      typeof item.jpName === 'string' && item.jpName.trim()
        ? item.jpName
        : typeof item.name === 'string'
          ? item.name
          : item.name?.['zh-HK'] || item.name?.ja || item.name?.en || '';
    const lat = Number(item.lat);
    const lng = Number(item.lng);
    const fp =
      rawName.trim() && Number.isFinite(lat) && Number.isFinite(lng)
        ? `${rawName.trim().toLowerCase()}|${lat.toFixed(4)}|${lng.toFixed(4)}`
        : '';

    if (id && seenIds.has(id)) return;
    if (fp && seenFingerprints.has(fp)) return;
    if (id) seenIds.add(id);
    if (fp) seenFingerprints.add(fp);
    result.push(item);
  };

  for (const item of Array.isArray(primary) ? primary : []) addItem(item);
  for (const item of Array.isArray(secondary) ? secondary : []) addItem(item);
  return result;
}

export function hasStoredLocalState() {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

export function syncLocalStorageMirror(state, updatedAt = Date.now()) {
  if (!state) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(SAVED_AT_KEY, String(updatedAt));
  } catch {
    // Ignore localStorage quota errors gracefully; IndexedDB keeps the full copy
  }
}

function normalizeInsurance(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    provider: typeof obj.provider === 'string' ? obj.provider : '',
    hotline: typeof obj.hotline === 'string' ? obj.hotline : '',
    policyNo: typeof obj.policyNo === 'string' ? obj.policyNo : '',
    medicalNote: typeof obj.medicalNote === 'string' ? obj.medicalNote : '',
  };
}

function normalizeIso2(code) {
  const clean = String(code || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(clean) ? clean : '';
}

function normalizeUserProfile(rawProfile) {
  const passports = Array.isArray(rawProfile?.homePassports)
    ? rawProfile.homePassports.map(normalizeIso2).filter(Boolean)
    : [];
  const manualCountries = Array.isArray(rawProfile?.visitedCountriesManual)
    ? rawProfile.visitedCountriesManual.map(normalizeIso2).filter(Boolean)
    : [];
  const homeCountry = normalizeIso2(rawProfile?.homeCountry);
  return {
    homePassports: Array.from(new Set(passports)),
    homeCountry,
    includeHomeInStats: Boolean(rawProfile?.includeHomeInStats),
    visitedCountriesManual: Array.from(new Set(manualCountries)),
    insurance: normalizeInsurance(rawProfile?.insurance),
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
    userProfile: normalizeUserProfile(parsed.userProfile),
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
  syncLocalStorageMirror(state, now);
}

export async function hydrateAppStateFromIdb() {
  requestPersistentStorage();
  const idbRec = await loadStateFromIdb();
  if (!idbRec?.value) return null;

  const hasLocal = hasStoredLocalState();
  let localTs = 0;
  try {
    localTs = Number(localStorage.getItem(SAVED_AT_KEY) || 0);
  } catch {
    localTs = 0;
  }

  if (!hasLocal || idbRec.updatedAt > localTs) {
    const normalized = normalizeLoadedState(idbRec.value);
    if (normalized) {
      syncLocalStorageMirror(normalized, idbRec.updatedAt || Date.now());
      return normalized;
    }
  }
  return null;
}

export function exportStateAsJson(state) {
  const payload = {
    app: 'Global Travel Pro',
    exportedAt: new Date().toISOString(),
    schemaVersion: 2,
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `global-travel-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
      userProfile: normalizeUserProfile(data.userProfile),
      activeTripId: data.trips.some((t) => t.id === data.activeTripId)
        ? data.activeTripId
        : data.trips[0].id,
    };
  } catch {
    return null;
  }
}
