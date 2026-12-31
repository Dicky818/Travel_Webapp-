import Dexie from 'dexie';

const DB_NAME = 'jp_travel_pro_db';
const APP_STATE_KV_KEY = 'app_state_v1';
const MAX_ROUTE_CACHE_ENTRIES = 400;

let dbInstance = null;
let persistRequested = false;

function getDb() {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbInstance) {
    try {
      dbInstance = new Dexie(DB_NAME);
      dbInstance.version(1).stores({
        kv: 'key',
        snapshots: 'id, tripId, createdAt',
        routeCache: 'key, updatedAt',
        mediaBlobs: 'id, tripId, kind, createdAt',
        ocrCache: 'key, updatedAt',
      });
    } catch {
      return null;
    }
  }
  return dbInstance;
}

/**
 * Ask the browser for persistent storage to reduce eviction risk (e.g., iOS Safari ITP).
 */
export async function requestPersistentStorage() {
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

export async function saveStateToIdb(state, updatedAt = Date.now()) {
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

export async function loadStateFromIdb() {
  const db = getDb();
  if (!db) return null;
  try {
    const rec = await db.kv.get(APP_STATE_KV_KEY);
    if (!rec || !rec.value) return null;
    return {
      value: rec.value,
      updatedAt: Number(rec.updatedAt || 0),
    };
  } catch {
    return null;
  }
}

export async function getCachedRoute(key) {
  const db = getDb();
  if (!db || !key) return null;
  try {
    const rec = await db.routeCache.get(key);
    return rec || null;
  } catch {
    return null;
  }
}

export async function putCachedRoute(key, routeObj) {
  const db = getDb();
  if (!db || !key || !routeObj) return false;
  try {
    await db.routeCache.put({
      key,
      ...routeObj,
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

export async function getAllCachedRoutes() {
  const db = getDb();
  if (!db) return {};
  try {
    const rows = await db.routeCache.toArray();
    const map = {};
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

export async function saveMediaBlob({ id, tripId = '', kind = 'receipt', dataUrl, mimeType = 'image/jpeg', name = '' }) {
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

export async function getMediaBlob(id) {
  const db = getDb();
  if (!db || !id) return null;
  try {
    const rec = await db.mediaBlobs.get(id);
    return rec || null;
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(id) {
  const db = getDb();
  if (!db || !id) return false;
  try {
    await db.mediaBlobs.delete(id);
    return true;
  } catch {
    return false;
  }
}

export async function deleteTripMediaBlobs(tripId, kind = '') {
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

export async function getMediaStorageStats() {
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

export async function pruneOrphanMediaBlobs(referencedIds = []) {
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

export async function getCachedOcr(key) {
  const db = getDb();
  if (!db || !key) return null;
  try {
    const rec = await db.ocrCache.get(key);
    return rec || null;
  } catch {
    return null;
  }
}

export async function putCachedOcr(key, parsedResult, rawText = '') {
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

