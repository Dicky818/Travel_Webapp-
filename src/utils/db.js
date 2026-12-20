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
