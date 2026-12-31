import type { PhotoFootprint, Trip } from '../types/travel';
import { getMediaBlob, saveMediaBlob } from './db';
import {
  createStampRecord,
  type AnyStamp,
  type CreateStampInput,
  type PassportStamp,
} from './passportEngine';

export const MEMORIES_ARCHIVE_FORMAT = 'gtp-memories-v1';

export interface ArchivePhotoFootprint {
  id: string;
  name: string;
  lat: number;
  lng: number;
  takenAt: string | null;
  direction: number | null;
  dayIndex: number | null;
  mediaId: string | null;
  inferredLocation: boolean;
}

export interface MemoriesTripLike {
  id?: string;
  title?: string;
  country?: string;
  region?: string;
  startDate?: string;
  stamps?: ReadonlyArray<AnyStamp>;
  photoFootprints?: ReadonlyArray<PhotoFootprint | ArchivePhotoFootprint>;
}

export interface MemoriesManifest {
  format: string;
  exportedAt?: string;
  tripTitle?: string;
  country?: string;
  region?: string;
  startDate?: string;
  stamps?: ReadonlyArray<CreateStampInput | AnyStamp>;
  photoFootprints?: ReadonlyArray<Partial<PhotoFootprint> & Record<string, unknown>>;
}

export interface MemoriesMergeResult {
  nextStamps: AnyStamp[];
  nextFootprints: Array<PhotoFootprint | ArchivePhotoFootprint>;
  addedStampsCount: number;
  addedFootprintsCount: number;
  skippedDuplicatesCount: number;
}

export interface ExtractedMemoriesZip {
  manifest: MemoriesManifest;
  mediaDataUrlById: Record<string, string>;
}

export interface ExportMemoriesZipResult {
  filename: string;
  stampCount: number;
  mediaCount: number;
  sizeBytes: number;
}

export interface ImportMemoriesZipResult extends MemoriesMergeResult {
  restoredMediaCount: number;
  sourceTitle: string;
}

function dataUrlToBytes(dataUrl: unknown): Uint8Array | null {
  if (typeof dataUrl !== 'string' || !dataUrl.includes(',')) return null;
  const b64 = dataUrl.split(',')[1];
  if (!b64) return null;
  const bin = globalThis.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToDataUrl(bytes: Uint8Array, mimeType = 'image/jpeg'): string {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return '';
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mimeType};base64,${globalThis.btoa(bin)}`;
}

/**
 * Pure buddy-exchange merge function with deduplication by ID and title|date.
 * Safe to unit test directly in Node.
 */
export function mergeMemoriesPayload(
  targetTrip: MemoriesTripLike | Partial<Trip> = {},
  manifest: Partial<MemoriesManifest> = {},
): MemoriesMergeResult {
  if (!manifest || manifest.format !== MEMORIES_ARCHIVE_FORMAT) {
    throw new Error('INVALID_MEMORIES_ARCHIVE');
  }

  const existingStamps: AnyStamp[] = Array.isArray(targetTrip.stamps) ? [...targetTrip.stamps] : [];
  const existingFootprints: Array<PhotoFootprint | ArchivePhotoFootprint> = Array.isArray(
    targetTrip.photoFootprints,
  )
    ? [...targetTrip.photoFootprints]
    : [];

  const stampIdSet = new Set(existingStamps.map((s) => s.id).filter(Boolean));
  const stampKeySet = new Set(
    existingStamps.map((s) => `${String(s.title || '').trim().toLowerCase()}|${s.date || ''}`),
  );

  const addedStamps: PassportStamp[] = [];
  let skippedDuplicatesCount = 0;

  for (const raw of manifest.stamps || []) {
    const normalized = createStampRecord(raw as CreateStampInput);
    const fp = `${normalized.title.trim().toLowerCase()}|${normalized.date}`;
    if (stampIdSet.has(normalized.id) || stampKeySet.has(fp)) {
      skippedDuplicatesCount += 1;
      continue;
    }
    stampIdSet.add(normalized.id);
    stampKeySet.add(fp);
    addedStamps.push(normalized);
  }

  const fpIdSet = new Set(existingFootprints.map((p) => p.id).filter(Boolean));
  const fpKeySet = new Set(
    existingFootprints.map((p) => `${Number(p.lat).toFixed(4)}|${Number(p.lng).toFixed(4)}|${p.takenAt || ''}`),
  );
  const addedFootprints: ArchivePhotoFootprint[] = [];

  for (const raw of manifest.photoFootprints || []) {
    const lat = Number(raw?.lat);
    const lng = Number(raw?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const takenAtStr = typeof raw.takenAt === 'string' ? raw.takenAt : '';
    const key = `${lat.toFixed(4)}|${lng.toFixed(4)}|${takenAtStr}`;
    if ((raw.id && fpIdSet.has(raw.id)) || fpKeySet.has(key)) {
      skippedDuplicatesCount += 1;
      continue;
    }
    if (raw.id) fpIdSet.add(raw.id);
    fpKeySet.add(key);
    addedFootprints.push({
      id: raw.id || `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: typeof raw.name === 'string' && raw.name ? raw.name : 'Photo',
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      takenAt: takenAtStr || null,
      direction: typeof raw.direction === 'number' ? raw.direction : null,
      dayIndex: typeof raw.dayIndex === 'number' ? raw.dayIndex : null,
      mediaId: typeof raw.mediaId === 'string' && raw.mediaId ? raw.mediaId : null,
      inferredLocation: Boolean(raw.inferredLocation),
    });
  }

  return {
    nextStamps: [...addedStamps, ...existingStamps],
    nextFootprints: [...existingFootprints, ...addedFootprints],
    addedStampsCount: addedStamps.length,
    addedFootprintsCount: addedFootprints.length,
    skippedDuplicatesCount,
  };
}

/**
 * Pure fflate archive serializer (Node & browser compatible).
 */
export async function createMemoriesZipBytes(
  manifest: MemoriesManifest,
  mediaDataUrlById: Record<string, string> = {},
): Promise<Uint8Array> {
  const { zipSync, strToU8 } = await import('fflate');
  const entries: Record<string, Uint8Array> = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
  };
  for (const [mediaId, dataUrl] of Object.entries(mediaDataUrlById || {})) {
    const bytes = dataUrlToBytes(dataUrl);
    if (bytes && bytes.length > 0) {
      entries[`media/${mediaId}.jpg`] = bytes;
    }
  }
  return zipSync(entries, { level: 6 });
}

/**
 * Pure fflate archive deserializer (Node & browser compatible).
 */
export async function extractMemoriesZipBytes(
  zipUint8: Uint8Array,
): Promise<ExtractedMemoriesZip> {
  const { unzipSync, strFromU8 } = await import('fflate');
  const files = unzipSync(zipUint8);
  const manifestBytes = files['manifest.json'];
  if (!manifestBytes) {
    throw new Error('INVALID_MEMORIES_ARCHIVE');
  }
  const manifest = JSON.parse(strFromU8(manifestBytes)) as MemoriesManifest | null;
  if (!manifest || manifest.format !== MEMORIES_ARCHIVE_FORMAT) {
    throw new Error('INVALID_MEMORIES_ARCHIVE');
  }

  const mediaDataUrlById: Record<string, string> = {};
  for (const [path, bytes] of Object.entries(files)) {
    const m = path.match(/^media\/(.+)\.(jpg|jpeg|png|webp)$/i);
    if (!m || !bytes?.length) continue;
    const mediaId = m[1];
    const ext = m[2].toLowerCase();
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    mediaDataUrlById[mediaId] = bytesToDataUrl(bytes, mime);
  }

  return { manifest, mediaDataUrlById };
}

function safeSlug(str = 'trip'): string {
  return (
    String(str || 'trip')
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'trip'
  );
}

/**
 * Exports active trip stamps, photo footprints, and referenced IndexedDB thumbnails
 * into a single portable `.gtp-memories.zip` buddy exchange archive.
 */
export async function exportTripMemoriesZip(
  trip: MemoriesTripLike | Partial<Trip> | null | undefined,
): Promise<ExportMemoriesZipResult> {
  if (!trip) throw new Error('NO_TRIP');
  const stamps = Array.isArray(trip.stamps) ? [...trip.stamps] : [];
  const photoFootprints = Array.isArray(trip.photoFootprints) ? [...trip.photoFootprints] : [];

  const mediaIds = new Set<string>();
  stamps.forEach((s) => {
    if ('photoMediaIds' in s && Array.isArray(s.photoMediaIds)) {
      s.photoMediaIds.forEach((id) => {
        if (typeof id === 'string' && id) mediaIds.add(id);
      });
    }
  });
  photoFootprints.forEach((p) => {
    if (p?.mediaId) mediaIds.add(p.mediaId);
  });

  const mediaDataUrlById: Record<string, string> = {};
  for (const mid of mediaIds) {
    const rec = await getMediaBlob(mid).catch(() => null);
    if (rec?.dataUrl) mediaDataUrlById[mid] = rec.dataUrl;
  }

  const manifest: MemoriesManifest = {
    format: MEMORIES_ARCHIVE_FORMAT,
    exportedAt: new Date().toISOString(),
    tripTitle: trip.title || '',
    country: trip.country || 'JP',
    region: trip.region || '',
    startDate: trip.startDate || '',
    stamps,
    photoFootprints: photoFootprints as MemoriesManifest['photoFootprints'],
  };

  const zipBytes = await createMemoriesZipBytes(manifest, mediaDataUrlById);
  const blob = new Blob([zipBytes as BlobPart], { type: 'application/zip' });
  const filename = `${safeSlug(trip.title)}.gtp-memories.zip`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);

  return {
    filename,
    stampCount: stamps.length,
    mediaCount: Object.keys(mediaDataUrlById).length,
    sizeBytes: blob.size,
  };
}

/**
 * Imports a buddy's `.gtp-memories.zip`, restores thumbnails into IndexedDB,
 * and returns deduplicated stamps & footprints ready to merge into targetTrip.
 */
export async function importTripMemoriesZip(
  file: File | null | undefined,
  targetTrip: MemoriesTripLike | Partial<Trip> | null | undefined,
): Promise<ImportMemoriesZipResult> {
  if (!file || !targetTrip) throw new Error('INVALID_MEMORIES_ARCHIVE');
  const buf = await file.arrayBuffer();
  const { manifest, mediaDataUrlById } = await extractMemoriesZipBytes(new Uint8Array(buf));

  let restoredMediaCount = 0;
  for (const [mediaId, dataUrl] of Object.entries(mediaDataUrlById)) {
    const ok = await saveMediaBlob({
      id: mediaId,
      tripId: targetTrip.id || '',
      kind: 'passport_stamp',
      dataUrl,
      mimeType: 'image/jpeg',
      name: `${mediaId}.jpg`,
    });
    if (ok) restoredMediaCount += 1;
  }

  const merged = mergeMemoriesPayload(targetTrip, manifest);
  return {
    ...merged,
    restoredMediaCount,
    sourceTitle: manifest.tripTitle || '',
  };
}
