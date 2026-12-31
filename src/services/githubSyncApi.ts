import { convertExternalTrip, isExternalTripSchema } from '../utils/tripImporter';
import type { AppState, GourmetItem, Trip } from '../types/travel';

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
}

export interface GitHubPullParams {
  owner: string;
  repo: string;
  branch?: string;
  token: string;
}

export interface GitHubPushParams extends GitHubPullParams {
  state: AppState;
}

export interface GitHubPullFullStateResult {
  mode: 'full_state';
  state: AppState;
  count: number;
  customGourmet: GourmetItem[];
  savedGourmetIds: string[];
  visitedGourmetIds: string[];
}

export interface GitHubPullMergeTripsResult {
  mode: 'merge_trips';
  trips: Trip[];
  count: number;
  customGourmet: GourmetItem[];
  savedGourmetIds: string[];
  visitedGourmetIds: string[];
}

export type GitHubPullResult = GitHubPullFullStateResult | GitHubPullMergeTripsResult;

export interface GitHubContentResponse {
  content?: string;
  sha?: string;
  [key: string]: unknown;
}

interface GourmetBackupFileResult {
  items: GourmetItem[];
  savedGourmetIds: string[];
  visitedGourmetIds: string[];
}

interface RawGourmetFile {
  items?: GourmetItem[];
  customGourmet?: GourmetItem[];
  savedGourmetIds?: string[];
  visitedGourmetIds?: string[];
}

interface RawTripsDataEnvelope {
  data?: Partial<AppState>;
  trips?: Trip[];
}

interface RawManifestFile {
  trips?: Array<{ file: string; [key: string]: unknown }>;
}

const SYNC_CFG_KEY = 'jp_travel_gh_sync_v1';

export function loadSyncConfig(): GitHubSyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (!raw) return { owner: 'Dicky818', repo: 'Travel_Webapp_Data', branch: 'main', token: '' };
    const parsed = JSON.parse(raw) as Partial<GitHubSyncConfig>;
    return {
      owner: parsed.owner || 'Dicky818',
      repo: parsed.repo || 'Travel_Webapp_Data',
      branch: parsed.branch || 'main',
      token: parsed.token || '',
    };
  } catch {
    return { owner: 'Dicky818', repo: 'Travel_Webapp_Data', branch: 'main', token: '' };
  }
}

export function saveSyncConfig(cfg: GitHubSyncConfig): void {
  try {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function decodeBase64Utf8(b64: string | undefined): string {
  const clean = String(b64 || '').replace(/\n/g, '');
  const binStr = atob(clean);
  const bytes = Uint8Array.from(binStr, (ch) => ch.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

async function ghFetch<T = GitHubContentResponse>(
  url: string,
  token: string,
  options: RequestInit = {},
): Promise<T> {
  const extraHeaders = (options.headers || {}) as Record<string, string>;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(token ? { Authorization: `Bearer ${token.trim()}` } : {}),
    ...extraHeaders,
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status}: ${errText.slice(0, 140)}`);
  }
  return (await res.json()) as T;
}

async function pullGourmetFile(
  base: string,
  branch: string,
  token: string,
): Promise<GourmetBackupFileResult> {
  try {
    const fileRes = await ghFetch(`${base}/gourmet.json?ref=${encodeURIComponent(branch)}`, token);
    const parsed = JSON.parse(decodeBase64Utf8(fileRes.content)) as GourmetItem[] | RawGourmetFile | null;
    const items: GourmetItem[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.items)
        ? parsed.items
        : Array.isArray(parsed?.customGourmet)
          ? parsed.customGourmet
          : [];
    const obj = !Array.isArray(parsed) ? parsed : null;
    return {
      items,
      savedGourmetIds: Array.isArray(obj?.savedGourmetIds) ? obj.savedGourmetIds : [],
      visitedGourmetIds: Array.isArray(obj?.visitedGourmetIds) ? obj.visitedGourmetIds : [],
    };
  } catch {
    return { items: [], savedGourmetIds: [], visitedGourmetIds: [] };
  }
}

async function pushGourmetFile({
  base,
  branch,
  token,
  state,
}: {
  base: string;
  branch: string;
  token: string;
  state: AppState;
}): Promise<GitHubContentResponse> {
  const url = `${base}/gourmet.json`;
  let existingSha: string | undefined = undefined;
  try {
    const existing = await ghFetch(`${url}?ref=${encodeURIComponent(branch)}`, token);
    existingSha = existing.sha;
  } catch {
    // File does not exist yet
  }
  const payload = {
    app: 'JP Travel Pro',
    updatedAt: new Date().toISOString(),
    schemaVersion: 1,
    items: Array.isArray(state?.customGourmet) ? state.customGourmet : [],
    savedGourmetIds: Array.isArray(state?.savedGourmetIds) ? state.savedGourmetIds : [],
    visitedGourmetIds: Array.isArray(state?.visitedGourmetIds) ? state.visitedGourmetIds : [],
  };
  return ghFetch(url, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `sync: update gourmet.json (${payload.items.length} items)`,
      branch,
      content: encodeBase64Utf8(JSON.stringify(payload, null, 2)),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });
}

export async function pullTripsFromPrivateRepo({
  owner,
  repo,
  branch = 'main',
  token,
}: GitHubPullParams): Promise<GitHubPullResult> {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;
  const gourmetPromise = pullGourmetFile(base, branch, token);

  // 1. Try native backup trips-data.json first
  try {
    const dataFile = await ghFetch(`${base}/trips-data.json?ref=${encodeURIComponent(branch)}`, token);
    const parsed = JSON.parse(decodeBase64Utf8(dataFile.content)) as RawTripsDataEnvelope | null;
    const payload = (parsed?.data?.trips ? parsed.data : parsed) as AppState | null;
    if (payload && Array.isArray(payload.trips) && payload.trips.length > 0) {
      const gourmet = await gourmetPromise;
      return {
        mode: 'full_state',
        state: payload,
        count: payload.trips.length,
        customGourmet: gourmet.items,
        savedGourmetIds: gourmet.savedGourmetIds,
        visitedGourmetIds: gourmet.visitedGourmetIds,
      };
    }
  } catch {
    // Fall through to manifest.json
  }

  // 2. Try manifest.json referencing individual trip JSON files
  const manifestFile = await ghFetch(`${base}/manifest.json?ref=${encodeURIComponent(branch)}`, token);
  const manifest = JSON.parse(decodeBase64Utf8(manifestFile.content)) as RawManifestFile | null;
  const entries = Array.isArray(manifest?.trips) ? manifest.trips : [];
  if (entries.length === 0) {
    throw new Error('manifest.json contains no trips');
  }

  const trips: Trip[] = [];
  for (const entry of entries) {
    const fileRes = await ghFetch(
      `${base}/${encodeURIComponent(entry.file)}?ref=${encodeURIComponent(branch)}`,
      token,
    );
    const rawTrip = JSON.parse(decodeBase64Utf8(fileRes.content)) as Record<string, unknown>;
    if (isExternalTripSchema(rawTrip)) {
      trips.push(convertExternalTrip(rawTrip, entry.file) as Trip);
    } else if (Array.isArray(rawTrip?.days)) {
      trips.push(rawTrip as unknown as Trip);
    }
  }
  const gourmet = await gourmetPromise;
  return {
    mode: 'merge_trips',
    trips,
    count: trips.length,
    customGourmet: gourmet.items,
    savedGourmetIds: gourmet.savedGourmetIds,
    visitedGourmetIds: gourmet.visitedGourmetIds,
  };
}

export async function pushStateToPrivateRepo({
  owner,
  repo,
  branch = 'main',
  token,
  state,
}: GitHubPushParams): Promise<GitHubContentResponse> {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;
  const path = 'trips-data.json';
  const url = `${base}/${path}`;

  let existingSha: string | undefined = undefined;
  try {
    const existing = await ghFetch(`${url}?ref=${encodeURIComponent(branch)}`, token);
    existingSha = existing.sha;
  } catch {
    // File does not exist yet
  }

  const payload = {
    app: 'JP Travel Pro',
    updatedAt: new Date().toISOString(),
    schemaVersion: 2,
    data: state,
  };

  const res = await ghFetch(url, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `sync: update JP Travel Pro data (${new Date().toISOString().slice(0, 16)})`,
      branch,
      content: encodeBase64Utf8(JSON.stringify(payload, null, 2)),
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  // Always back up user's custom gourmet list to dedicated gourmet.json
  try {
    await pushGourmetFile({ base, branch, token, state });
  } catch {
    // Non-fatal; trips-data.json already includes customGourmet
  }

  return res;
}
