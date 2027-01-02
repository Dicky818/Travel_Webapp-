import Dexie, { type EntityTable } from 'dexie';
import type { AppState, CachedRouteEntry, MediaBlobRecord } from '../types/travel';
import type { VaultDocRecord, VaultSecurityConfig } from './vaultCrypto';

const DB_NAME = 'jp_travel_pro_db';
const APP_STATE_KV_KEY = 'app_state_v1';
const VAULT_CONFIG_KV_KEY = 'vault_config_v1';
const MAX_ROUTE_CACHE_ENTRIES = 400;

export interface KvRecord<T = unknown> {
  key: string;
  value: T;
  updatedAt: number;
}

export interface SnapshotTableRecord {
  id: string;
  tripId: string;
  createdAt: string | number;
  [key: string]: unknown;
}

export interface RouteCacheRecord extends CachedRouteEntry {
  key: string;
  points?: Array<[number, number]>;
  profile?: string;
  lineName?: string;
  updatedAt: number;
}

export type RouteCacheInput = Omit<RouteCacheRecord, 'key' | 'updatedAt'> &
  Partial<Pick<RouteCacheRecord, 'key' | 'updatedAt'>>;

export interface OcrCacheRecord<T = unknown> {
  key: string;
  parsed: T;
  rawText: string;
  updatedAt: number;
}

export interface MediaBlobInput {
  id: string;
  tripId?: string;
  kind?: string;
  dataUrl: string;
  mimeType?: string;
  name?: string;
}

export interface MediaStorageStats {
  count: number;
  maxCount: number;
  approxKb: number;
}

export interface StoredAppStateRecord {
  value: AppState;
  updatedAt: number;
}

type TravelProDb = Dexie & {
  kv: EntityTable<KvRecord<unknown>, 'key'>;
  snapshots: EntityTable<SnapshotTableRecord, 'id'>;
  routeCache: EntityTable<RouteCacheRecord, 'key'>;
  mediaBlobs: EntityTable<MediaBlobRecord, 'id'>;
  ocrCache: EntityTable<OcrCacheRecord<unknown>, 'key'>;
  vaultDocs: EntityTable<VaultDocRecord, 'id'>;
};

let dbInstance: TravelProDb | null = null;
let persistRequested = false;

function getDb(): TravelProDb | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbInstance) {
    try {
      const db = new Dexie(DB_NAME) as TravelProDb;
      db.version(1).stores({
        kv: 'key',
        snapshots: 'id, tripId, createdAt',
        routeCache: 'key, updatedAt',
        mediaBlobs: 'id, tripId, kind, createdAt',
        ocrCache: 'key, updatedAt',
      });
      // v4.2.0: Dedicated vaultDocs store isolated from mediaBlobs 600-item FIFO pruning
      db.version(2).stores({
        kv: 'key',
        snapshots: 'id, tripId, createdAt',
        routeCache: 'key, updatedAt',
        mediaBlobs: 'id, tripId, kind, createdAt',
        ocrCache: 'key, updatedAt',
        vaultDocs: 'id, tripId, category, createdAt, updatedAt',
      });
      dbInstance = db;
    } catch {
      return null;
    }
  }
  return dbInstance;
}

/**
 * Ask the browser for persistent storage to reduce eviction risk (e.g., iOS Safari ITP).
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (persistRequested) return false;
  persistRequested = true;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.storage?.persist === 'function') {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported or denied storage persistence requests
  }
  return false;
}

export async function saveStateToIdb(state: AppState, updatedAt = Date.now()): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.kv.put({
      key: APP_STATE_KV_KEY,
      value: state,
      updatedAt,
    });
    return true;
  } catch {
    return false;
  }
}

export async function loadStateFromIdb(): Promise<StoredAppStateRecord | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const rec = await db.kv.get(APP_STATE_KV_KEY);
    if (!rec || !rec.value) return null;
    return {
      value: rec.value as AppState,
      updatedAt: Number(rec.updatedAt || 0),
    };
  } catch {
    return null;
  }
}

export async function getCachedRoute(key: string): Promise<RouteCacheRecord | null> {
  const db = getDb();
  if (!db || !key) return null;
  try {
    const rec = await db.routeCache.get(key);
    return rec || null;
  } catch {
    return null;
  }
}

export async function putCachedRoute(
  key: string,
  routeObj: RouteCacheInput | null | undefined,
): Promise<boolean> {
  const db = getDb();
  if (!db || !key || !routeObj) return false;
  try {
    await db.routeCache.put({
      ...routeObj,
      key,
      updatedAt: Date.now(),
    });
    const total = await db.routeCache.count();
    if (total > MAX_ROUTE_CACHE_ENTRIES) {
      const oldest = await db.routeCache
        .orderBy('updatedAt')
        .limit(total - MAX_ROUTE_CACHE_ENTRIES)
        .primaryKeys();
      if (oldest.length > 0) {
        await db.routeCache.bulkDelete(oldest);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function getAllCachedRoutes(): Promise<Record<string, RouteCacheRecord>> {
  const db = getDb();
  if (!db) return {};
  try {
    const rows = await db.routeCache.toArray();
    const map: Record<string, RouteCacheRecord> = {};
    for (const row of rows) {
      if (row?.key) {
        map[row.key] = row;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export const MAX_MEDIA_BLOBS = 600;
const MAX_OCR_CACHE_ENTRIES = 100;

export async function saveMediaBlob({
  id,
  tripId = '',
  kind = 'receipt',
  dataUrl,
  mimeType = 'image/jpeg',
  name = '',
}: MediaBlobInput): Promise<boolean> {
  const db = getDb();
  if (!db || !id || !dataUrl) return false;
  try {
    await db.mediaBlobs.put({
      id,
      tripId,
      kind,
      dataUrl,
      mimeType,
      name,
      createdAt: Date.now(),
    });
    const total = await db.mediaBlobs.count();
    if (total > MAX_MEDIA_BLOBS) {
      const oldest = await db.mediaBlobs
        .orderBy('createdAt')
        .limit(total - MAX_MEDIA_BLOBS)
        .primaryKeys();
      if (oldest.length > 0) {
        await db.mediaBlobs.bulkDelete(oldest);
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function getMediaBlob(id: string): Promise<MediaBlobRecord | null> {
  const db = getDb();
  if (!db || !id) return null;
  try {
    const rec = await db.mediaBlobs.get(id);
    return rec || null;
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(id: string): Promise<boolean> {
  const db = getDb();
  if (!db || !id) return false;
  try {
    await db.mediaBlobs.delete(id);
    return true;
  } catch {
    return false;
  }
}

export async function deleteTripMediaBlobs(tripId: string, kind = ''): Promise<boolean> {
  const db = getDb();
  if (!db || !tripId) return false;
  try {
    let rows = await db.mediaBlobs.where('tripId').equals(tripId).toArray();
    if (kind) {
      rows = rows.filter((r) => r.kind === kind);
    }
    const keys = rows.map((r) => r.id).filter(Boolean);
    if (keys.length > 0) {
      await db.mediaBlobs.bulkDelete(keys);
    }
    return true;
  } catch {
    return false;
  }
}

export async function getMediaStorageStats(): Promise<MediaStorageStats> {
  const db = getDb();
  if (!db) return { count: 0, maxCount: MAX_MEDIA_BLOBS, approxKb: 0 };
  try {
    const rows = await db.mediaBlobs.toArray();
    let totalBytes = 0;
    for (const r of rows) {
      totalBytes += typeof r?.dataUrl === 'string' ? r.dataUrl.length : 0;
    }
    return {
      count: rows.length,
      maxCount: MAX_MEDIA_BLOBS,
      approxKb: Math.round(totalBytes / 1024),
    };
  } catch {
    return { count: 0, maxCount: MAX_MEDIA_BLOBS, approxKb: 0 };
  }
}

export async function pruneOrphanMediaBlobs(
  referencedIds: Iterable<string> | Set<string> = [],
): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  try {
    const keepSet = referencedIds instanceof Set ? referencedIds : new Set(referencedIds || []);
    const allKeys = await db.mediaBlobs.toCollection().primaryKeys();
    const orphans = allKeys.filter((k) => !keepSet.has(k));
    if (orphans.length > 0) {
      await db.mediaBlobs.bulkDelete(orphans);
    }
    return orphans.length;
  } catch {
    return 0;
  }
}

export async function getCachedOcr<T = unknown>(
  key: string,
): Promise<OcrCacheRecord<T> | null> {
  const db = getDb();
  if (!db || !key) return null;
  try {
    const rec = await db.ocrCache.get(key);
    return (rec as OcrCacheRecord<T> | undefined) || null;
  } catch {
    return null;
  }
}

export async function putCachedOcr<T = unknown>(
  key: string,
  parsedResult: T | null | undefined,
  rawText = '',
): Promise<boolean> {
  const db = getDb();
  if (!db || !key || !parsedResult) return false;
  try {
    await db.ocrCache.put({
      key,
      parsed: parsedResult,
      rawText,
      updatedAt: Date.now(),
    });
    const total = await db.ocrCache.count();
    if (total > MAX_OCR_CACHE_ENTRIES) {
      const oldest = await db.ocrCache
        .orderBy('updatedAt')
        .limit(total - MAX_OCR_CACHE_ENTRIES)
        .primaryKeys();
      if (oldest.length > 0) {
        await db.ocrCache.bulkDelete(oldest);
      }
    }
    return true;
  } catch {
    return false;
  }
}

// ===== v4.2.0 Isolated Travel Document Vault (Dexie v2 `vaultDocs` + `vault_config_v1`) =====

export async function saveVaultDoc(record: VaultDocRecord): Promise<boolean> {
  const db = getDb();
  if (!db || !record?.id) return false;
  try {
    await db.vaultDocs.put(record);
    return true;
  } catch {
    return false;
  }
}

export async function getVaultDoc(id: string): Promise<VaultDocRecord | null> {
  const db = getDb();
  if (!db || !id) return null;
  try {
    return (await db.vaultDocs.get(id)) || null;
  } catch {
    return null;
  }
}

export async function listVaultDocs(tripId?: string): Promise<VaultDocRecord[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = tripId
      ? await db.vaultDocs.where('tripId').equals(tripId).toArray()
      : await db.vaultDocs.toArray();
    return rows.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  } catch {
    return [];
  }
}

export async function deleteVaultDoc(id: string): Promise<boolean> {
  const db = getDb();
  if (!db || !id) return false;
  try {
    await db.vaultDocs.delete(id);
    return true;
  } catch {
    return false;
  }
}

export async function clearAllVaultDocs(): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.vaultDocs.clear();
    return true;
  } catch {
    return false;
  }
}

export async function saveVaultConfig(config: VaultSecurityConfig): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.kv.put({
      key: VAULT_CONFIG_KV_KEY,
      value: config,
      updatedAt: Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function loadVaultConfig(): Promise<VaultSecurityConfig | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const rec = await db.kv.get(VAULT_CONFIG_KV_KEY);
    return (rec?.value as VaultSecurityConfig | undefined) || null;
  } catch {
    return null;
  }
}

export async function clearVaultConfig(): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    await db.kv.delete(VAULT_CONFIG_KV_KEY);
    return true;
  } catch {
    return false;
  }
}

