import { GLOBAL_CITIES, JAPAN_CITIES, POPULAR_JAPAN_PRESETS } from '../data/japanCities.js';
import { saveMediaBlob } from './db.js';
import { haversineKm } from './geo.js';
import { createTimeoutController } from './http.js';
import { createStampRecord, loadWorldCountriesGeoJson, suggestStampPreset } from './passportEngine.js';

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

function toTimestampMs(isoOrMs) {
  if (typeof isoOrMs === 'number' && Number.isFinite(isoOrMs)) return isoOrMs;
  if (!isoOrMs) return null;
  const str = String(isoOrMs).trim();
  if (!str) return null;
  const parsed = Date.parse(str.includes('Z') || /[+-]\d{2}:\d{2}$/.test(str) ? str : `${str}Z`);
  return Number.isFinite(parsed) ? parsed : null;
}

function isValidCoord(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  return (
    Number.isFinite(la) &&
    Number.isFinite(ln) &&
    Math.abs(la) <= 90 &&
    Math.abs(ln) <= 180 &&
    !(Math.abs(la) < 1e-6 && Math.abs(ln) < 1e-6)
  );
}

/**
 * Pure EXIF metadata extractor supporting BOTH GPS-tagged photos and GPS-less photos
 * (e.g. WhatsApp/LINE received photos) with timestamp extraction and lastModified fallback.
 */
export function parseExifMetadata(tags = {}, fallbackLastModifiedMs = null) {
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

  const hasGps = isValidCoord(lat, lng);
  const exif = tags.exif || tags;
  let takenAt =
    parseExifDateTime(exif.DateTimeOriginal) ||
    parseExifDateTime(exif.CreateDate) ||
    parseExifDateTime(exif.DateTime) ||
    null;

  if (!takenAt && Number.isFinite(Number(fallbackLastModifiedMs)) && Number(fallbackLastModifiedMs) > 0) {
    takenAt = new Date(Number(fallbackLastModifiedMs)).toISOString().slice(0, 19);
  }

  let direction = null;
  const rawDir = exif.GPSImgDirection?.description;
  if (rawDir !== undefined && Number.isFinite(Number(rawDir))) {
    direction = Number(Number(rawDir).toFixed(1));
  }

  return {
    hasGps,
    lat: hasGps ? Number(lat.toFixed(6)) : null,
    lng: hasGps ? Number(lng.toFixed(6)) : null,
    takenAt,
    takenMs: toTimestampMs(takenAt),
    direction,
  };
}

/**
 * Pure EXIF coordinate & timestamp extractor (safe in Node & browser).
 * Backward-compatible API returning null when GPS is absent.
 */
export function parseExifCoordsAndDate(tags = {}) {
  const meta = parseExifMetadata(tags);
  if (!meta.hasGps) return null;
  return {
    lat: meta.lat,
    lng: meta.lng,
    takenAt: meta.takenAt,
    direction: meta.direction,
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

/**
 * Temporal interpolation for missing-GPS photos (e.g. received via WhatsApp/LINE).
 * If a GPS-less photo has GPS-tagged neighbor(s) within `maxGapHours` (default 4h),
 * interpolates coordinates proportionally between prev & next (when <= 120 km apart)
 * or snaps to the single nearest neighbor within `maxGapHours`.
 * Photos outside `maxGapHours` safely stay unlocated (never fabricated).
 */
export function interpolateMissingPhotoCoords(photos = [], maxGapHours = 4) {
  const maxGapMs = Math.max(0.25, Number(maxGapHours) || 4) * 3600 * 1000;
  const normalized = (photos || []).map((p, idx) => {
    const takenMs = p.takenMs ?? toTimestampMs(p.takenAt);
    const hasGps = isValidCoord(p.lat, p.lng);
    return {
      ...p,
      _origIdx: idx,
      lat: hasGps ? Number(Number(p.lat).toFixed(6)) : null,
      lng: hasGps ? Number(Number(p.lng).toFixed(6)) : null,
      takenMs,
      hasGps,
      inferredLocation: Boolean(p.inferredLocation && hasGps),
    };
  });

  const gpsAnchored = normalized
    .filter((p) => p.hasGps && Number.isFinite(p.takenMs))
    .sort((a, b) => a.takenMs - b.takenMs);

  if (gpsAnchored.length === 0) {
    return normalized.map(({ _origIdx, ...rest }) => rest);
  }

  return normalized.map(({ _origIdx, ...photo }) => {
    if (photo.hasGps || !Number.isFinite(photo.takenMs)) return photo;

    // Binary/linear search for surrounding GPS anchors
    let prev = null;
    let next = null;
    for (let i = 0; i < gpsAnchored.length; i += 1) {
      const anchor = gpsAnchored[i];
      if (anchor.takenMs <= photo.takenMs) {
        prev = anchor;
      } else {
        next = anchor;
        break;
      }
    }

    const prevDelta = prev ? photo.takenMs - prev.takenMs : Infinity;
    const nextDelta = next ? next.takenMs - photo.takenMs : Infinity;
    const prevOk = prev && prevDelta <= maxGapMs;
    const nextOk = next && nextDelta <= maxGapMs;

    if (prevOk && nextOk) {
      const span = next.takenMs - prev.takenMs;
      const distKm = haversineKm([prev.lat, prev.lng], [next.lat, next.lng]);
      if (span > 0 && distKm <= 120) {
        const ratio = (photo.takenMs - prev.takenMs) / span;
        return {
          ...photo,
          lat: Number((prev.lat + (next.lat - prev.lat) * ratio).toFixed(6)),
          lng: Number((prev.lng + (next.lng - prev.lng) * ratio).toFixed(6)),
          inferredLocation: true,
          inferredMethod: 'interpolated',
        };
      }
      // Large jump (e.g. flight between prev and next): snap to temporally closer anchor
      const closer = prevDelta <= nextDelta ? prev : next;
      return {
        ...photo,
        lat: closer.lat,
        lng: closer.lng,
        inferredLocation: true,
        inferredMethod: 'nearest',
      };
    }

    if (prevOk || nextOk) {
      const anchor = prevOk ? prev : next;
      return {
        ...photo,
        lat: anchor.lat,
        lng: anchor.lng,
        inferredLocation: true,
        inferredMethod: 'nearest',
      };
    }

    return photo;
  });
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonCoords(lng, lat, rings) {
  if (!Array.isArray(rings) || rings.length === 0) return false;
  if (!pointInRing(lng, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i += 1) {
    if (pointInRing(lng, lat, rings[i])) return false;
  }
  return true;
}

/**
 * Pure offline Point-in-Polygon country lookup against Natural Earth 110m GeoJSON.
 */
export function findCountryForCoords(lat, lng, worldFc = null) {
  if (!isValidCoord(lat, lng) || !Array.isArray(worldFc?.features)) return null;
  const nLat = Number(lat);
  const nLng = Number(lng);
  for (const feat of worldFc.features) {
    const geom = feat?.geometry;
    if (!geom) continue;
    let hit = false;
    if (geom.type === 'Polygon') {
      hit = pointInPolygonCoords(nLng, nLat, geom.coordinates);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates || []) {
        if (pointInPolygonCoords(nLng, nLat, poly)) {
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      return {
        iso: String(feat.properties?.iso || '').toUpperCase(),
        name: feat.properties?.name || feat.properties?.iso || '',
      };
    }
  }
  return null;
}

/**
 * Pure offline place label resolver combining:
 * 1. Bundled 181-country Natural Earth polygons (`worldFc`)
 * 2. Popular Japan landmarks (`POPULAR_JAPAN_PRESETS`, <= 1.5 km)
 * 3. Bundled major cities (`JAPAN_CITIES` + `GLOBAL_CITIES`, <= 85 km)
 * 4. Optional offline `airportStore` (5,341 global commercial airports)
 * Zero paid API keys & zero network calls!
 */
export function resolveOfflinePlaceForCoords(
  lat,
  lng,
  { worldFc = null, airportStore = null, lang = 'zh-HK' } = {},
) {
  if (!isValidCoord(lat, lng)) {
    return { country: 'JP', city: '', placeName: '' };
  }

  let countryMatch = findCountryForCoords(lat, lng, worldFc);
  let bestLandmark = null;
  let bestLandmarkKm = 1.5;

  for (const preset of POPULAR_JAPAN_PRESETS) {
    const d = haversineKm([lat, lng], [preset.lat, preset.lng]);
    if (d <= bestLandmarkKm) {
      bestLandmarkKm = d;
      bestLandmark = preset;
    }
  }

  let bestCity = null;
  let bestCityKm = 85;
  for (const c of JAPAN_CITIES) {
    const d = haversineKm([lat, lng], [c.lat, c.lng]);
    if (d <= bestCityKm) {
      bestCityKm = d;
      bestCity = { country: 'JP', name: c.names?.[lang] || c.names?.['zh-HK'] || c.names?.en || c.id };
    }
  }
  for (const c of GLOBAL_CITIES) {
    const d = haversineKm([lat, lng], [c.lat, c.lng]);
    if (d <= bestCityKm) {
      bestCityKm = d;
      bestCity = { country: c.country, name: c.names?.[lang] || c.names?.['zh-HK'] || c.names?.en || c.id };
    }
  }

  // Nearest airport fallback for worldwide cities & coastal shorelines
  let nearestAp = null;
  let nearestApKm = 160;
  if (Array.isArray(airportStore?.list)) {
    for (const ap of airportStore.list) {
      if (Math.abs(ap.lat - lat) > 2.2 || Math.abs(ap.lng - lng) > 2.5) continue;
      const d = haversineKm([lat, lng], [ap.lat, ap.lng]);
      if (d < nearestApKm) {
        nearestApKm = d;
        nearestAp = ap;
      }
    }
  }

  const country =
    countryMatch?.iso ||
    bestCity?.country ||
    (bestLandmark ? 'JP' : '') ||
    nearestAp?.country ||
    'JP';

  const city =
    bestCity?.name ||
    nearestAp?.city ||
    countryMatch?.name ||
    country;

  let placeName = '';
  if (bestLandmark) {
    placeName = bestLandmark.name?.[lang] || bestLandmark.name?.['zh-HK'] || bestLandmark.name?.en || '';
  } else if (nearestAp && nearestApKm <= 3.5) {
    placeName = `${nearestAp.name} (${nearestAp.iata})`;
  } else if (city) {
    placeName = city;
  } else {
    placeName = `${Number(lat).toFixed(3)}, ${Number(lng).toFixed(3)}`;
  }

  return { country, city, placeName };
}

function dayDiffInclusive(startYmd, endYmd) {
  if (!startYmd || !endYmd) return 1;
  const a = new Date(`${startYmd.slice(0, 10)}T00:00:00Z`);
  const b = new Date(`${endYmd.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 1;
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000)) + 1);
}

/**
 * Pure multi-trip + spot EXIF clustering engine.
 * Splits candidate trips whenever time gap > `gapHours` (48h) OR distance jump > `jumpKm` (300km).
 * Groups nearby photos within `spotRadiusM` (350m) on the same day into Passport Stamps.
 */
export function clusterPhotosIntoTrips(
  rawPhotos = [],
  {
    gapHours = 48,
    jumpKm = 300,
    spotRadiusM = 350,
    maxInterpolateHours = 4,
    worldFc = null,
    airportStore = null,
    lang = 'zh-HK',
  } = {},
) {
  const interpolated = interpolateMissingPhotoCoords(rawPhotos, maxInterpolateHours);
  const located = interpolated
    .filter((p) => isValidCoord(p.lat, p.lng))
    .sort((a, b) => (a.takenMs ?? 0) - (b.takenMs ?? 0));
  const unlocated = interpolated.filter((p) => !isValidCoord(p.lat, p.lng));

  const maxGapMs = Math.max(1, Number(gapHours) || 48) * 3600 * 1000;
  const maxJumpKm = Math.max(10, Number(jumpKm) || 300);
  const spotRadiusKm = Math.max(0.05, (Number(spotRadiusM) || 350) / 1000);

  // 1. Split chronologically into candidate trips
  const rawTripGroups = [];
  for (const ph of located) {
    const currentGroup = rawTripGroups[rawTripGroups.length - 1];
    if (!currentGroup) {
      rawTripGroups.push([ph]);
      continue;
    }
    const prev = currentGroup[currentGroup.length - 1];
    const timeDelta =
      Number.isFinite(ph.takenMs) && Number.isFinite(prev.takenMs)
        ? Math.abs(ph.takenMs - prev.takenMs)
        : 0;
    const distKm = haversineKm([prev.lat, prev.lng], [ph.lat, ph.lng]);
    if (timeDelta > maxGapMs || distKm > maxJumpKm) {
      rawTripGroups.push([ph]);
    } else {
      currentGroup.push(ph);
    }
  }

  // 2. Within each trip, cluster spots within `spotRadiusKm` on the same calendar day
  const trips = rawTripGroups.map((group, gIdx) => {
    const spotClusters = [];
    for (const ph of group) {
      const phDate = (ph.takenAt || new Date().toISOString()).slice(0, 10);
      let matchedSpot = null;
      for (let i = spotClusters.length - 1; i >= 0; i -= 1) {
        const sp = spotClusters[i];
        if (sp.date !== phDate) continue;
        const d = haversineKm([sp.lat, sp.lng], [ph.lat, ph.lng]);
        if (d <= spotRadiusKm) {
          matchedSpot = sp;
          break;
        }
      }

      if (matchedSpot) {
        const n = matchedSpot.photos.length;
        matchedSpot.lat = Number(((matchedSpot.lat * n + ph.lat) / (n + 1)).toFixed(6));
        matchedSpot.lng = Number(((matchedSpot.lng * n + ph.lng) / (n + 1)).toFixed(6));
        matchedSpot.photos.push(ph);
        if (ph.inferredLocation) matchedSpot.inferredCount += 1;
      } else {
        spotClusters.push({
          id: `spot_${gIdx}_${spotClusters.length + 1}`,
          date: phDate,
          takenAt: ph.takenAt || `${phDate}T12:00:00`,
          lat: ph.lat,
          lng: ph.lng,
          photos: [ph],
          inferredCount: ph.inferredLocation ? 1 : 0,
        });
      }
    }

    // 3. Resolve offline country/city/place labels for each spot & merge same-day duplicate landmarks
    const countryTallies = {};
    const cityTallies = {};
    const labeledSpots = [];

    for (const sp of spotClusters) {
      const place = resolveOfflinePlaceForCoords(sp.lat, sp.lng, { worldFc, airportStore, lang });
      countryTallies[place.country] = (countryTallies[place.country] || 0) + sp.photos.length;
      if (place.city) {
        cityTallies[place.city] = (cityTallies[place.city] || 0) + sp.photos.length;
      }
      const isNamedLandmark = Boolean(place.placeName && place.placeName !== place.city);
      const dup = isNamedLandmark
        ? labeledSpots.find(
            (prev) =>
              prev.date === sp.date &&
              prev.isNamedLandmark &&
              prev.resolvedTitle === place.placeName &&
              haversineKm([prev.lat, prev.lng], [sp.lat, sp.lng]) <= 2.0,
          )
        : null;

      if (dup) {
        const totalN = dup.photos.length + sp.photos.length;
        dup.lat = Number(((dup.lat * dup.photos.length + sp.lat * sp.photos.length) / totalN).toFixed(6));
        dup.lng = Number(((dup.lng * dup.photos.length + sp.lng * sp.photos.length) / totalN).toFixed(6));
        dup.photos = [...dup.photos, ...sp.photos];
        dup.inferredCount += sp.inferredCount;
      } else {
        labeledSpots.push({
          ...sp,
          place,
          isNamedLandmark,
          resolvedTitle: isNamedLandmark ? place.placeName : '',
        });
      }
    }

    const spots = labeledSpots.map((sp, spIdx) => {
      const { place } = sp;
      const spotTitle = sp.resolvedTitle || `${place.city || place.country} #${spIdx + 1}`;
      const preset = suggestStampPreset({ title: spotTitle });
      const mediaIds = sp.photos.map((x) => x.mediaId).filter(Boolean);

      return {
        id: sp.id,
        date: sp.date,
        takenAt: sp.takenAt,
        lat: sp.lat,
        lng: sp.lng,
        photos: sp.photos,
        inferredCount: sp.inferredCount,
        title: spotTitle,
        country: place.country,
        city: place.city,
        photoCount: sp.photos.length,
        mediaIds,
        stampDraft: createStampRecord({
          title: spotTitle,
          country: place.country,
          city: place.city,
          date: sp.date,
          lat: sp.lat,
          lng: sp.lng,
          iconId: preset.iconId,
          shape: preset.shape,
          inkColor: preset.inkColor,
          gpsVerified: sp.inferredCount < sp.photos.length,
          photoMediaIds: mediaIds.slice(0, 6),
        }),
      };
    });

    const dominantCountry =
      Object.entries(countryTallies).sort((a, b) => b[1] - a[1])[0]?.[0] || 'JP';
    const dominantCity =
      Object.entries(cityTallies).sort((a, b) => b[1] - a[1])[0]?.[0] || dominantCountry;

    const dates = spots.map((s) => s.date).filter(Boolean).sort();
    const startDate = dates[0] || new Date().toISOString().slice(0, 10);
    const endDate = dates[dates.length - 1] || startDate;
    const daysCount = dayDiffInclusive(startDate, endDate);
    const inferredCount = group.filter((p) => p.inferredLocation).length;

    return {
      id: `discovered_trip_${gIdx + 1}_${startDate}`,
      title: `${dominantCity} · ${startDate.slice(0, 7)}`,
      country: dominantCountry,
      region: dominantCity,
      startDate,
      endDate,
      daysCount,
      photoCount: group.length,
      gpsCount: group.length - inferredCount,
      inferredCount,
      spots,
      photos: group,
    };
  });

  return {
    trips,
    unlocatedPhotos: unlocated,
    stats: {
      totalPhotos: rawPhotos.length,
      locatedCount: located.length,
      inferredCount: located.filter((p) => p.inferredLocation).length,
      unlocatedCount: unlocated.length,
      tripCount: trips.length,
      spotCount: trips.reduce((acc, tr) => acc + tr.spots.length, 0),
    },
  };
}

/**
 * Optional, explicit user-triggered reverse-geocoding via keyless Photon (rate-limited <= 1 req/s).
 * Never called automatically; only runs if the user clicks "Refine Place Names Online".
 */
export async function enrichDiscoveredTripsOnline(trips = [], signal) {
  const updated = [];
  for (const tr of trips) {
    const nextSpots = [];
    for (const sp of tr.spots || []) {
      if (signal?.aborted) break;
      let nextTitle = sp.title;
      let nextCity = sp.city;
      try {
        const { signal: reqSignal, cleanup } = createTimeoutController(4500, signal);
        try {
          const url = `https://photon.komoot.io/reverse?lon=${encodeURIComponent(sp.lng)}&lat=${encodeURIComponent(sp.lat)}`;
          const res = await fetch(url, { signal: reqSignal });
          if (res.ok) {
            const data = await res.json();
            const prop = data?.features?.[0]?.properties;
            if (prop) {
              const label = prop.name || prop.district || prop.city || prop.locality;
              if (label) nextTitle = String(label);
              if (prop.city || prop.county || prop.state) {
                nextCity = String(prop.city || prop.county || prop.state);
              }
            }
          }
        } finally {
          cleanup();
        }
        // Polite 1s spacing between free Photon requests
        await new Promise((r) => setTimeout(r, 950));
      } catch {
        // Keep offline resolved label silently on timeout/offline
      }
      nextSpots.push({
        ...sp,
        title: nextTitle,
        city: nextCity,
        stampDraft: createStampRecord({
          ...sp.stampDraft,
          title: nextTitle,
          city: nextCity,
        }),
      });
    }
    updated.push({
      ...tr,
      spots: nextSpots,
    });
  }
  return updated;
}

async function createPhotoThumbnail(file, maxSize = 320, quality = 0.72) {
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

/**
 * Local-only batch EXIF reader for Photo Trip Discovery.
 * Reads GPS + timestamps for all photos (including GPS-less photos for 4h temporal interpolation),
 * saves lightweight JPEG thumbnails in Dexie IndexedDB (`kind: 'passport_stamp'`),
 * and loads bundled offline world/airport datasets for zero-API-key clustering.
 */
export async function extractPhotoMetadataBatch(
  files,
  { tripId = '', onProgress, lang = 'zh-HK', airportStore = null } = {},
) {
  const list = Array.from(files || []);
  if (!list.length) {
    return clusterPhotosIntoTrips([], { lang });
  }

  const [exifMod, worldFc] = await Promise.all([
    import('exifreader'),
    loadWorldCountriesGeoJson().catch(() => null),
  ]);
  const ExifReader = exifMod.default || exifMod;

  const photos = [];
  for (let i = 0; i < list.length; i += 1) {
    const file = list[i];
    onProgress?.({ current: i + 1, total: list.length, fileName: file.name || '' });
    try {
      const buf = await file.arrayBuffer();
      let tags = {};
      try {
        tags = ExifReader.load(buf, { expanded: true }) || {};
      } catch {
        tags = {};
      }
      const meta = parseExifMetadata(tags, file.lastModified);
      const id = `photo_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
      const mediaId = `stamp_img_${id}`;
      const thumbDataUrl = await createPhotoThumbnail(file, 320, 0.72);
      if (thumbDataUrl) {
        await saveMediaBlob({
          id: mediaId,
          tripId,
          kind: 'passport_stamp',
          dataUrl: thumbDataUrl,
          mimeType: 'image/jpeg',
          name: file.name || 'photo.jpg',
        });
      }
      photos.push({
        id,
        name: file.name || 'Photo',
        lat: meta.lat,
        lng: meta.lng,
        hasGps: meta.hasGps,
        takenAt: meta.takenAt,
        takenMs: meta.takenMs,
        direction: meta.direction,
        mediaId: thumbDataUrl ? mediaId : null,
      });
    } catch {
      // Skip unreadable file safely
    }
  }

  return clusterPhotosIntoTrips(photos, {
    worldFc,
    airportStore,
    lang,
  });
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
      const thumbDataUrl = await createPhotoThumbnail(file, 240, 0.65);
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
