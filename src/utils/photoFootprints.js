import { saveMediaBlob } from './db.js';

function dmsArrayToDecimal(dms) {
  if (!Array.isArray(dms) || dms.length < 3) return NaN;
  const toNum = (item) => {
    if (typeof item === 'number') return item;
    if (Array.isArray(item) && item.length >= 2 && Number(item[1]) !== 0) {
      return Number(item[0]) / Number(item[1]);
    }
    if (typeof item === 'string') {
      const parts = item.split('/');
      if (parts.length === 2 && Number(parts[1]) !== 0) {
        return Number(parts[0]) / Number(parts[1]);
      }
      return Number(item);
    }
    return NaN;
  };
  const deg = toNum(dms[0]);
  const min = toNum(dms[1]);
  const sec = toNum(dms[2]);
  if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return NaN;
  return deg + min / 60 + sec / 3600;
}

function parseExifDateTime(raw) {
  if (!raw) return null;
  const str = typeof raw === 'string' ? raw : raw.description || (Array.isArray(raw.value) ? raw.value[0] : '');
  if (!str) return null;
  const m = String(str).match(/(\d{4})[:\-](\d{2})[:\-](\d{2})(?:[T\s]+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  const [, y, mo, d, hh = '00', mm = '00', ss = '00'] = m;
  return `${y}-${mo}-${d}T${hh}:${mm}:${ss}`;
}

/**
 * Pure EXIF coordinate & timestamp extractor (safe in Node & browser).
 * Handles both ExifReader expanded mode (`tags.gps`) and standard DMS tags.
 */
export function parseExifCoordsAndDate(tags = {}) {
  let lat = NaN;
  let lng = NaN;

  if (tags.gps && Number.isFinite(Number(tags.gps.Latitude)) && Number.isFinite(Number(tags.gps.Longitude))) {
    lat = Number(tags.gps.Latitude);
    lng = Number(tags.gps.Longitude);
  } else {
    const exif = tags.exif || tags;
    const rawLat = exif.GPSLatitude;
    const rawLng = exif.GPSLongitude;
    if (rawLat?.value !== undefined && rawLng?.value !== undefined) {
      const absLat = Array.isArray(rawLat.value)
        ? dmsArrayToDecimal(rawLat.value)
        : Number(rawLat.description ?? rawLat.value);
      const absLng = Array.isArray(rawLng.value)
        ? dmsArrayToDecimal(rawLng.value)
        : Number(rawLng.description ?? rawLng.value);
      const latRef = String(
        (Array.isArray(exif.GPSLatitudeRef?.value) ? exif.GPSLatitudeRef.value[0] : exif.GPSLatitudeRef?.value) ||
          exif.GPSLatitudeRef?.description ||
          'N',
      ).toUpperCase();
      const lngRef = String(
        (Array.isArray(exif.GPSLongitudeRef?.value) ? exif.GPSLongitudeRef.value[0] : exif.GPSLongitudeRef?.value) ||
          exif.GPSLongitudeRef?.description ||
          'E',
      ).toUpperCase();

      if (Number.isFinite(absLat) && Number.isFinite(absLng)) {
        lat = latRef.startsWith('S') ? -Math.abs(absLat) : Math.abs(absLat);
        lng = lngRef.startsWith('W') ? -Math.abs(absLng) : Math.abs(absLng);
      }
    }
  }

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180 ||
    (Math.abs(lat) < 1e-6 && Math.abs(lng) < 1e-6)
  ) {
    return null;
  }

  const exif = tags.exif || tags;
  const takenAt =
    parseExifDateTime(exif.DateTimeOriginal) ||
    parseExifDateTime(exif.CreateDate) ||
    parseExifDateTime(exif.DateTime) ||
    null;

  let direction = null;
  const rawDir = exif.GPSImgDirection?.description ?? tags.gps?.Altitude;
  if (exif.GPSImgDirection?.description !== undefined && Number.isFinite(Number(rawDir))) {
    direction = Number(Number(rawDir).toFixed(1));
  }

  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    takenAt,
    direction,
  };
}

/**
 * Maps an ISO date/datetime string to a 0-based trip day index, or null if outside range.
 */
export function mapDateToTripDay(isoDate, tripStartDate, daysCount = 1) {
  if (!isoDate || !tripStartDate) return null;
  const datePart = String(isoDate).slice(0, 10);
  const parsed = new Date(`${datePart}T00:00:00Z`);
  const start = new Date(`${String(tripStartDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || Number.isNaN(start.getTime())) return null;
  const diff = Math.round((parsed.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  const maxDays = Math.max(1, Number(daysCount) || 1);
  if (diff >= 0 && diff < maxDays) return diff;
  return null;
}

async function createPhotoThumbnail(file, maxSize = 240, quality = 0.65) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image decode failed'));
      el.src = objectUrl;
    });
    const ratio = Math.min(1, maxSize / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxSize) * ratio));
    const h = Math.max(1, Math.round((img.naturalHeight || maxSize) * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function extractPhotoFootprints(files, { tripId = '', tripStartDate = '', daysCount = 1 } = {}) {
  const list = Array.from(files || []);
  if (!list.length) return { footprints: [], skippedCount: 0 };

  const mod = await import('exifreader');
  const ExifReader = mod.default || mod;
  const footprints = [];
  let skippedCount = 0;

  for (const file of list) {
    try {
      const buf = await file.arrayBuffer();
      const tags = ExifReader.load(buf, { expanded: true });
      const parsed = parseExifCoordsAndDate(tags);
      if (!parsed) {
        skippedCount += 1;
        continue;
      }

      const id = `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const mediaId = `media_${id}`;
      const thumbDataUrl = await createPhotoThumbnail(file);
      if (thumbDataUrl) {
        await saveMediaBlob({
          id: mediaId,
          tripId,
          kind: 'photo_footprint',
          dataUrl: thumbDataUrl,
          mimeType: 'image/jpeg',
          name: file.name || 'photo.jpg',
        });
      }

      footprints.push({
        id,
        name: file.name || 'Photo',
        lat: parsed.lat,
        lng: parsed.lng,
        takenAt: parsed.takenAt,
        direction: parsed.direction,
        dayIndex: mapDateToTripDay(parsed.takenAt, tripStartDate, daysCount),
        mediaId: thumbDataUrl ? mediaId : null,
      });
    } catch {
      skippedCount += 1;
    }
  }

  return { footprints, skippedCount };
}
