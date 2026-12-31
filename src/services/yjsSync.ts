import type { AppState, GourmetItem, Trip, TripDay } from '../types/travel';

export interface YjsMergeStats {
  tripsCount: number;
  stopsCount: number;
  expensesCount: number;
}

export interface YjsMergeResult {
  mergedState: AppState;
  updateBase64: string;
  stats: YjsMergeStats;
}

export interface GitHubCrdtSyncParams {
  owner: string;
  repo: string;
  branch?: string;
  token: string;
  localState: AppState;
}

export interface GitHubCrdtSyncResult {
  mergedState: AppState;
  stats: YjsMergeStats;
  retries: number;
}

interface MergeableEntity {
  id?: string;
  updatedAt?: unknown;
  createdAt?: unknown;
}

interface GitHubFileResponse {
  sha?: string;
  content?: string;
}

interface RawCrdtFilePayload {
  yjsUpdate?: string;
}

interface RawLegacyStateFile {
  data?: Partial<AppState>;
  trips?: Trip[];
  customGourmet?: GourmetItem[];
}

interface RawGourmetBackupFile {
  items?: GourmetItem[];
  customGourmet?: GourmetItem[];
}

const CRDT_PATH = 'trips-crdt.yjs.json';
const LEGACY_DATA_PATH = 'trips-data.json';

function uint8ToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToUint8(b64: string | undefined): Uint8Array {
  const clean = String(b64 || '').replace(/\s+/g, '');
  if (!clean) return new Uint8Array(0);
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function encodeBase64Utf8(text: string): string {
  return uint8ToBase64(new TextEncoder().encode(text));
}

function decodeBase64Utf8(b64: string | undefined): string {
  return new TextDecoder('utf-8').decode(base64ToUint8(b64));
}

function itemTimestamp(item: MergeableEntity | null | undefined): number {
  if (!item) return 0;
  const raw = item.updatedAt || item.createdAt || 0;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function mergeArrayById<T extends MergeableEntity>(localArr: T[] = [], remoteArr: T[] = []): T[] {
  const map = new Map<string, T>();
  for (const item of remoteArr) {
    if (!item) continue;
    const key = item.id || JSON.stringify(item);
    map.set(key, item);
  }
  for (const item of localArr) {
    if (!item) continue;
    const key = item.id || JSON.stringify(item);
    if (!map.has(key)) {
      map.set(key, item);
    } else {
      const prev = map.get(key);
      if (itemTimestamp(item) >= itemTimestamp(prev)) {
        map.set(key, item);
      }
    }
  }
  return Array.from(map.values());
}

function mergeTripRecords(localTrip: Trip, remoteTrip: Trip | null): Trip {
  if (!remoteTrip) return localTrip;

  const localTs = itemTimestamp(localTrip);
  const remoteTs = itemTimestamp(remoteTrip);
  const base: Trip =
    localTs >= remoteTs ? { ...remoteTrip, ...localTrip } : { ...localTrip, ...remoteTrip };

  // Merge days by day.id while preserving stops added concurrently on either device
  const dayMap = new Map<string, TripDay>();
  for (const d of remoteTrip.days || []) {
    if (d?.id) dayMap.set(d.id, d);
  }
  const mergedDays: TripDay[] = [];
  const seenDayIds = new Set<string>();

  for (const rDay of remoteTrip.days || []) {
    const lDay = (localTrip.days || []).find((d) => d.id === rDay.id);
    if (!lDay) {
      mergedDays.push(rDay);
      seenDayIds.add(rDay.id);
    } else {
      mergedDays.push({
        ...(localTs >= remoteTs ? rDay : lDay),
        ...(localTs >= remoteTs ? lDay : rDay),
        stops: mergeArrayById(lDay.stops || [], rDay.stops || []),
      });
      seenDayIds.add(rDay.id);
    }
  }
  for (const lDay of localTrip.days || []) {
    if (!seenDayIds.has(lDay.id)) {
      mergedDays.push(lDay);
    }
  }

  return {
    ...base,
    days: mergedDays,
    expenses: mergeArrayById(localTrip.expenses || [], remoteTrip.expenses || []),
    wishlist: mergeArrayById(localTrip.wishlist || [], remoteTrip.wishlist || []),
    packing: mergeArrayById(localTrip.packing || [], remoteTrip.packing || []),
    flights: mergeArrayById(localTrip.flights || [], remoteTrip.flights || []),
    accommodations: mergeArrayById(localTrip.accommodations || [], remoteTrip.accommodations || []),
    importedTracks: mergeArrayById(localTrip.importedTracks || [], remoteTrip.importedTracks || []),
    photoFootprints: mergeArrayById(localTrip.photoFootprints || [], remoteTrip.photoFootprints || []),
    snapshots: mergeArrayById(localTrip.snapshots || [], remoteTrip.snapshots || []).slice(0, 20),
    members: Array.from(new Set([...(remoteTrip.members || []), ...(localTrip.members || [])])),
    updatedAt: new Date(Math.max(localTs, remoteTs, Date.now())).toISOString(),
  };
}

/**
 * Merges a local JP Travel Pro appState with a remote Yjs update (or seed state)
 * using Y.Doc + Y.Map keyed by stable IDs so concurrent edits never clobber each other.
 */
export async function mergeStatesWithYjs(
  localState: AppState,
  remoteUpdateBase64 = '',
  seedRemoteState: Partial<AppState> | null = null,
): Promise<YjsMergeResult> {
  const Y = await import('yjs');
  const doc = new Y.Doc();

  if (remoteUpdateBase64) {
    const updateBytes = base64ToUint8(remoteUpdateBase64);
    if (updateBytes.length > 0) {
      Y.applyUpdate(doc, updateBytes);
    }
  }

  const tripsMap = doc.getMap<Trip>('trips');
  const metaMap = doc.getMap<unknown>('meta');

  // Optional seed from legacy trips-data.json when CRDT file does not exist yet
  if (seedRemoteState && Array.isArray(seedRemoteState.trips)) {
    doc.transact(() => {
      for (const tr of seedRemoteState.trips || []) {
        if (tr?.id && !tripsMap.has(tr.id)) {
          tripsMap.set(tr.id, tr);
        }
      }
      if (Array.isArray(seedRemoteState.customGourmet) && !metaMap.has('customGourmet')) {
        metaMap.set('customGourmet', seedRemoteState.customGourmet);
      }
      if (Array.isArray(seedRemoteState.savedGourmetIds) && !metaMap.has('savedGourmetIds')) {
        metaMap.set('savedGourmetIds', seedRemoteState.savedGourmetIds);
      }
      if (Array.isArray(seedRemoteState.visitedGourmetIds) && !metaMap.has('visitedGourmetIds')) {
        metaMap.set('visitedGourmetIds', seedRemoteState.visitedGourmetIds);
      }
    });
  }

  // Merge local trips & collections into Y.Doc
  doc.transact(() => {
    for (const localTrip of localState?.trips || []) {
      if (!localTrip?.id) continue;
      const remoteTrip = tripsMap.get(localTrip.id) || null;
      tripsMap.set(localTrip.id, mergeTripRecords(localTrip, remoteTrip));
    }

    const remoteCustomGourmet = (metaMap.get('customGourmet') as GourmetItem[] | undefined) || [];
    metaMap.set(
      'customGourmet',
      mergeArrayById(localState?.customGourmet || [], remoteCustomGourmet),
    );

    const remoteSaved = (metaMap.get('savedGourmetIds') as string[] | undefined) || [];
    metaMap.set(
      'savedGourmetIds',
      Array.from(new Set([...remoteSaved, ...(localState?.savedGourmetIds || [])])),
    );

    const remoteVisited = (metaMap.get('visitedGourmetIds') as string[] | undefined) || [];
    metaMap.set(
      'visitedGourmetIds',
      Array.from(new Set([...remoteVisited, ...(localState?.visitedGourmetIds || [])])),
    );

    if (localState?.lang && !metaMap.has('lang')) {
      metaMap.set('lang', localState.lang);
    }
  });

  const mergedTrips: Trip[] = Array.from(tripsMap.values());
  const stopsCount = mergedTrips.reduce(
    (acc, tr) => acc + (tr.days || []).reduce((dAcc, d) => dAcc + (d.stops?.length || 0), 0),
    0,
  );
  const expensesCount = mergedTrips.reduce((acc, tr) => acc + (tr.expenses?.length || 0), 0);

  const mergedState: AppState = {
    ...localState,
    trips: mergedTrips,
    activeTripId: mergedTrips.some((t) => t.id === localState?.activeTripId)
      ? localState.activeTripId
      : mergedTrips[0]?.id || '',
    customGourmet: (metaMap.get('customGourmet') as GourmetItem[] | undefined) || [],
    savedGourmetIds: (metaMap.get('savedGourmetIds') as string[] | undefined) || [],
    visitedGourmetIds: (metaMap.get('visitedGourmetIds') as string[] | undefined) || [],
  };

  const fullUpdate = Y.encodeStateAsUpdate(doc);
  return {
    mergedState,
    updateBase64: uint8ToBase64(fullUpdate),
    stats: {
      tripsCount: mergedTrips.length,
      stopsCount,
      expensesCount,
    },
  };
}

async function ghApiFetch(
  url: string,
  token: string,
  options: RequestInit = {},
): Promise<Response> {
  const extraHeaders = (options.headers || {}) as Record<string, string>;
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token.trim()}` } : {}),
      ...extraHeaders,
    },
  });
  return res;
}

/**
 * L2 Zero-Server Collaboration: Pull -> Yjs CRDT merge -> Push with optimistic SHA locking
 * and automatic conflict retry on HTTP 409/422.
 */
export async function syncWithGitHubCrdt({
  owner,
  repo,
  branch = 'main',
  token,
  localState,
}: GitHubCrdtSyncParams): Promise<GitHubCrdtSyncResult> {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`;
  const crdtUrl = `${base}/${CRDT_PATH}`;
  const legacyUrl = `${base}/${LEGACY_DATA_PATH}`;
  const maxRetries = 3;

  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    let remoteSha: string | undefined = undefined;
    let remoteUpdateBase64 = '';
    let seedState: Partial<AppState> | null = null;

    const getRes = await ghApiFetch(`${crdtUrl}?ref=${encodeURIComponent(branch)}`, token);
    if (getRes.ok) {
      const json = (await getRes.json()) as GitHubFileResponse;
      remoteSha = json.sha;
      try {
        const parsed = JSON.parse(decodeBase64Utf8(json.content)) as RawCrdtFilePayload | null;
        remoteUpdateBase64 = parsed?.yjsUpdate || '';
      } catch {
        remoteUpdateBase64 = '';
      }
    } else if (getRes.status === 404) {
      // Seed from existing trips-data.json so current users migrate smoothly
      const legacyRes = await ghApiFetch(`${legacyUrl}?ref=${encodeURIComponent(branch)}`, token);
      if (legacyRes.ok) {
        const legacyJson = (await legacyRes.json()) as GitHubFileResponse;
        try {
          const parsedLegacy = JSON.parse(
            decodeBase64Utf8(legacyJson.content),
          ) as RawLegacyStateFile | null;
          seedState = parsedLegacy?.data?.trips ? parsedLegacy.data : (parsedLegacy as Partial<AppState> | null);
        } catch {
          seedState = null;
        }
      }
      // Best-effort seed customGourmet from dedicated gourmet.json
      try {
        const gRes = await ghApiFetch(`${base}/gourmet.json?ref=${encodeURIComponent(branch)}`, token);
        if (gRes.ok) {
          const gJson = (await gRes.json()) as GitHubFileResponse;
          const parsedG = JSON.parse(decodeBase64Utf8(gJson.content)) as
            | GourmetItem[]
            | RawGourmetBackupFile
            | null;
          const gItems: GourmetItem[] = Array.isArray(parsedG)
            ? parsedG
            : Array.isArray(parsedG?.items)
              ? parsedG.items
              : Array.isArray(parsedG?.customGourmet)
                ? parsedG.customGourmet
                : [];
          if (gItems.length > 0) {
            seedState = {
              ...(seedState || { trips: [] }),
              customGourmet: [...(seedState?.customGourmet || []), ...gItems],
            };
          }
        }
      } catch {
        // Non-fatal
      }
    } else {
      const errText = await getRes.text().catch(() => '');
      throw new Error(`GitHub API ${getRes.status}: ${errText.slice(0, 140)}`);
    }

    const { mergedState, updateBase64, stats } = await mergeStatesWithYjs(
      localState,
      remoteUpdateBase64,
      seedState,
    );

    const crdtPayload = {
      app: 'JP Travel Pro',
      format: 'yjs-crdt-v1',
      updatedAt: new Date().toISOString(),
      stats,
      yjsUpdate: updateBase64,
    };

    const putRes = await ghApiFetch(crdtUrl, token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `sync(crdt): merge JP Travel Pro (${stats.tripsCount} trips, ${stats.stopsCount} stops)`,
        branch,
        content: encodeBase64Utf8(JSON.stringify(crdtPayload, null, 2)),
        ...(remoteSha ? { sha: remoteSha } : {}),
      }),
    });

    if (putRes.ok) {
      // Best-effort update of human-readable trips-data.json for backward compatibility
      try {
        let legacySha: string | undefined = undefined;
        const lGet = await ghApiFetch(`${legacyUrl}?ref=${encodeURIComponent(branch)}`, token);
        if (lGet.ok) {
          const lJson = (await lGet.json()) as GitHubFileResponse;
          legacySha = lJson.sha;
        }
        await ghApiFetch(legacyUrl, token, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `sync: update readable snapshot (${new Date().toISOString().slice(0, 16)})`,
            branch,
            content: encodeBase64Utf8(
              JSON.stringify(
                { app: 'JP Travel Pro', updatedAt: new Date().toISOString(), schemaVersion: 3, data: mergedState },
                null,
                2,
              ),
            ),
            ...(legacySha ? { sha: legacySha } : {}),
          }),
        });
      } catch {
        // Non-fatal; CRDT file is authoritative
      }

      // Best-effort update of dedicated gourmet.json backup
      try {
        const gourmetUrl = `${base}/gourmet.json`;
        let gSha: string | undefined = undefined;
        const gGet = await ghApiFetch(`${gourmetUrl}?ref=${encodeURIComponent(branch)}`, token);
        if (gGet.ok) {
          const gJson = (await gGet.json()) as GitHubFileResponse;
          gSha = gJson.sha;
        }
        await ghApiFetch(gourmetUrl, token, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `sync: update gourmet.json (${(mergedState.customGourmet || []).length} items)`,
            branch,
            content: encodeBase64Utf8(
              JSON.stringify(
                {
                  app: 'JP Travel Pro',
                  updatedAt: new Date().toISOString(),
                  schemaVersion: 1,
                  items: mergedState.customGourmet || [],
                  savedGourmetIds: mergedState.savedGourmetIds || [],
                  visitedGourmetIds: mergedState.visitedGourmetIds || [],
                },
                null,
                2,
              ),
            ),
            ...(gSha ? { sha: gSha } : {}),
          }),
        });
      } catch {
        // Non-fatal
      }

      return { mergedState, stats, retries: attempt };
    }

    if (putRes.status === 409 || putRes.status === 422) {
      // Concurrent push occurred; loop to re-pull and merge via Y.applyUpdate
      continue;
    }

    const errText = await putRes.text().catch(() => '');
    throw new Error(`GitHub API ${putRes.status}: ${errText.slice(0, 140)}`);
  }

  throw new Error('CRDT sync conflict persisted after 3 retries');
}
