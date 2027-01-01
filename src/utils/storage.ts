import { createSeedTrips } from '../data/seedTrips';
import type {
  AppState,
  GourmetItem,
  PackingTemplate,
  Trip,
  UserInsurance,
  UserProfile,
} from '../types/travel';
import { loadStateFromIdb, requestPersistentStorage, saveStateToIdb } from './db';
import { normalizeLang } from './i18n';
import { normalizeThemeMode } from './theme';

export const STORAGE_KEY = 'jp_travel_pro_state_v1';
const SAVED_AT_KEY = 'jp_travel_pro_saved_at_v1';

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

export function buildDefaultState(): AppState {
  const trips = createSeedTrips() as Trip[];
  return {
    version: 1,
    lang: 'zh-HK',
    theme: 'system',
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

export function mergeGourmetLists(
  primary: ReadonlyArray<GourmetItem> = [],
  secondary: ReadonlyArray<GourmetItem> = [],
): GourmetItem[] {
  const result: GourmetItem[] = [];
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();

  const addItem = (item: GourmetItem): void => {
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

export function hasStoredLocalState(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    return false;
  }
}

export function syncLocalStorageMirror(
  state: AppState | null | undefined,
  updatedAt: number = Date.now(),
): void {
  if (!state) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(SAVED_AT_KEY, String(updatedAt));
  } catch {
    // Ignore localStorage quota errors gracefully; IndexedDB keeps the full copy
  }
}

function normalizeInsurance(raw: unknown): UserInsurance {
  const obj = isObjectRecord(raw) ? raw : {};
  return {
    provider: typeof obj.provider === 'string' ? obj.provider : '',
    hotline: typeof obj.hotline === 'string' ? obj.hotline : '',
    policyNo: typeof obj.policyNo === 'string' ? obj.policyNo : '',
    medicalNote: typeof obj.medicalNote === 'string' ? obj.medicalNote : '',
  };
}

function normalizeIso2(code: unknown): string {
  const clean = String(code || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(clean) ? clean : '';
}

function normalizeUserProfile(rawProfile: unknown): UserProfile {
  const profile = isObjectRecord(rawProfile) ? rawProfile : {};
  const passports = Array.isArray(profile.homePassports)
    ? profile.homePassports.map(normalizeIso2).filter(Boolean)
    : [];
  const manualCountries = Array.isArray(profile.visitedCountriesManual)
    ? profile.visitedCountriesManual.map(normalizeIso2).filter(Boolean)
    : [];
  const homeCountry = normalizeIso2(profile.homeCountry);
  return {
    homePassports: Array.from(new Set(passports)),
    homeCountry,
    includeHomeInStats: Boolean(profile.includeHomeInStats),
    visitedCountriesManual: Array.from(new Set(manualCountries)),
    insurance: normalizeInsurance(profile.insurance),
  };
}

function normalizeLoadedState(parsed: unknown): AppState | null {
  if (!isObjectRecord(parsed) || !Array.isArray(parsed.trips) || parsed.trips.length === 0) {
    return null;
  }
  const trips = parsed.trips as Trip[];
  const activeTripIdCandidate = typeof parsed.activeTripId === 'string' ? parsed.activeTripId : '';
  const activeExists = trips.some((tr) => tr.id === activeTripIdCandidate);
  return {
    ...buildDefaultState(),
    ...(parsed as Partial<AppState>),
    trips,
    lang: normalizeLang(parsed.lang),
    theme: normalizeThemeMode(parsed.theme),
    baseCurrency: typeof parsed.baseCurrency === 'string' && parsed.baseCurrency ? parsed.baseCurrency : 'HKD',
    userProfile: normalizeUserProfile(parsed.userProfile),
    activeTripId: activeExists ? activeTripIdCandidate : trips[0].id,
    customGourmet: Array.isArray(parsed.customGourmet) ? (parsed.customGourmet as GourmetItem[]) : [],
    savedGourmetIds: Array.isArray(parsed.savedGourmetIds) ? (parsed.savedGourmetIds as string[]) : [],
    visitedGourmetIds: Array.isArray(parsed.visitedGourmetIds) ? (parsed.visitedGourmetIds as string[]) : [],
    packingTemplates: Array.isArray(parsed.packingTemplates)
      ? (parsed.packingTemplates as PackingTemplate[])
      : [],
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed: unknown = JSON.parse(raw);
    return normalizeLoadedState(parsed) || buildDefaultState();
  } catch {
    return buildDefaultState();
  }
}

export function saveAppState(state: AppState): void {
  const now = Date.now();
  // Fire-and-forget write to IndexedDB (bypasses ~5MB localStorage quota limit)
  void saveStateToIdb(state, now);
  syncLocalStorageMirror(state, now);
}

export async function hydrateAppStateFromIdb(): Promise<AppState | null> {
  void requestPersistentStorage();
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

export function exportStateAsJson(state: AppState): void {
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

export function parseImportedBackupJson(rawText: string): AppState | null {
  try {
    const parsed: unknown = JSON.parse(rawText);
    const data =
      isObjectRecord(parsed) && isObjectRecord(parsed.data) && Array.isArray(parsed.data.trips)
        ? parsed.data
        : parsed;
    if (!isObjectRecord(data) || !Array.isArray(data.trips) || data.trips.length === 0) {
      return null;
    }
    const trips = data.trips as Trip[];
    const activeTripIdCandidate = typeof data.activeTripId === 'string' ? data.activeTripId : '';
    return {
      ...buildDefaultState(),
      ...(data as Partial<AppState>),
      trips,
      lang: normalizeLang(data.lang),
      userProfile: normalizeUserProfile(data.userProfile),
      activeTripId: trips.some((t) => t.id === activeTripIdCandidate)
        ? activeTripIdCandidate
        : trips[0].id,
    };
  } catch {
    return null;
  }
}
