import { featureCollection, point } from '@turf/helpers';
import nearestPoint from '@turf/nearest-point';
import type { Feature, Point } from 'geojson';

export type LatLngTuple = readonly [number, number];

export type TransitMode = 'walk' | 'rail' | 'shinkansen' | 'bus' | 'taxi' | 'drive';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface CoordLike {
  lat?: number | string | null;
  lng?: number | string | null;
}

export interface DayStopsLike {
  stops?: Array<{ lat?: number; lng?: number }>;
}

export function haversineKm([lat1, lon1]: LatLngTuple, [lat2, lon2]: LatLngTuple): number {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return 0;
  }
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const TRANSIT_MODES: TransitMode[] = ['walk', 'rail', 'shinkansen', 'bus', 'taxi', 'drive'];

export function suggestTransitMode(km: number): 'walk' | 'shinkansen' | 'rail' {
  if (km <= 1.3) return 'walk';
  if (km >= 95) return 'shinkansen';
  return 'rail';
}

export function estimateTransitMinutes(km: number, mode: TransitMode | string = 'rail'): number {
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

export function computeDayDistanceKm(stops: Array<{ lat?: number; lng?: number }> = []): number {
  let total = 0;
  for (let i = 1; i < stops.length; i += 1) {
    const prev = stops[i - 1];
    const curr = stops[i];
    if (
      prev &&
      curr &&
      typeof prev.lat === 'number' &&
      typeof prev.lng === 'number' &&
      typeof curr.lat === 'number' &&
      typeof curr.lng === 'number' &&
      Number.isFinite(prev.lat) &&
      Number.isFinite(curr.lat)
    ) {
      total += haversineKm([prev.lat, prev.lng], [curr.lat, curr.lng]);
    }
  }
  return Number(total.toFixed(2));
}

export function computeTripDistanceKm(days: DayStopsLike[] = []): number {
  let total = 0;
  for (const d of days) {
    total += computeDayDistanceKm(d.stops || []);
  }
  return Number(total.toFixed(1));
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseGoogleMapsCoords(url: string | null | undefined): LatLngPoint | null {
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

export function findNearestCandidate<T extends CoordLike>(
  originLat: number | string,
  originLng: number | string,
  items: T[] = [],
): { item: T; distanceKm: number } | null {
  const oLat = Number(originLat);
  const oLng = Number(originLng);
  if (!Number.isFinite(oLat) || !Number.isFinite(oLng) || !Array.isArray(items) || items.length === 0) {
    return null;
  }

  const features: Array<Feature<Point, { idx: number }>> = [];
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
