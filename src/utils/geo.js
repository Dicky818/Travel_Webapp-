import { featureCollection, point } from '@turf/helpers';
import nearestPoint from '@turf/nearest-point';

export function haversineKm([lat1, lon1], [lat2, lon2]) {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return 0;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const TRANSIT_MODES = ['walk', 'rail', 'shinkansen', 'bus', 'taxi', 'drive'];

export function suggestTransitMode(km) {
  if (km <= 1.3) return 'walk';
  if (km >= 95) return 'shinkansen';
  return 'rail';
}

export function estimateTransitMinutes(km, mode = 'rail') {
  if (!Number.isFinite(km) || km <= 0.03) return 2;
  switch (mode) {
    case 'walk':
      return Math.max(2, Math.round((km * 1.25) / 4.5 * 60));
    case 'shinkansen':
      return Math.max(18, Math.round(14 + (km / 220) * 60));
    case 'bus':
      return Math.max(6, Math.round(6 + (km * 1.35) / 22 * 60));
    case 'taxi':
    case 'drive':
      return Math.max(5, Math.round(4 + (km * 1.3) / 34 * 60));
    case 'rail':
    default:
      return Math.max(5, Math.round(5 + (km * 1.25) / 36 * 60));
  }
}

export function computeDayDistanceKm(stops = []) {
  let total = 0;
  for (let i = 1; i < stops.length; i += 1) {
    const prev = stops[i - 1];
    const curr = stops[i];
    if (prev && curr && Number.isFinite(prev.lat) && Number.isFinite(curr.lat)) {
      total += haversineKm([prev.lat, prev.lng], [curr.lat, curr.lng]);
    }
  }
  return Number(total.toFixed(2));
}

export function computeTripDistanceKm(days = []) {
  let total = 0;
  for (const d of days) {
    total += computeDayDistanceKm(d.stops || []);
  }
  return Number(total.toFixed(1));
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseGoogleMapsCoords(url) {
  if (!url || typeof url !== 'string') return null;
  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    return { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };
  }
  const qMatch = url.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) {
    return { lat: Number(qMatch[1]), lng: Number(qMatch[2]) };
  }
  const bangMatch = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (bangMatch) {
    return { lat: Number(bangMatch[1]), lng: Number(bangMatch[2]) };
  }
  return null;
}

export function findNearestCandidate(originLat, originLng, items = []) {
  const oLat = Number(originLat);
  const oLng = Number(originLng);
  if (!Number.isFinite(oLat) || !Number.isFinite(oLng) || !Array.isArray(items) || items.length === 0) {
    return null;
  }

  const features = [];
  items.forEach((item, idx) => {
    const lat = Number(item?.lat);
    const lng = Number(item?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      features.push(point([lng, lat], { idx }));
    }
  });
  if (features.length === 0) return null;

  const nearest = nearestPoint(point([oLng, oLat]), featureCollection(features));
  const item = items[nearest.properties.idx];
  const distanceKm = Number(
    haversineKm([oLat, oLng], [Number(item.lat), Number(item.lng)]).toFixed(2),
  );
  return { item, distanceKm };
}
