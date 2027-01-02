import { buildLegCacheKey } from '../services/routingApi';
import type { CachedRouteEntry, Stop, Trip, TripDay } from '../types/travel';
import { estimateTransitMinutes, haversineKm } from './geo';

export type DiagnosticSeverity = 'error' | 'warn';
export type DiagnosticKind =
  | 'overlap'
  | 'transit_conflict'
  | 'before_open'
  | 'near_close'
  | 'after_close';

export interface ItineraryIssue {
  id: string;
  stopId: string;
  prevStopId?: string;
  severity: DiagnosticSeverity;
  kind: DiagnosticKind;
  gapMin?: number;
  needMin?: number;
  km?: number;
  openTime?: string;
  closeTime?: string;
  arrivalTime?: string;
}

export interface DayDiagnosticResult {
  errorCount: number;
  warnCount: number;
  totalKm: number;
  issues: ItineraryIssue[];
  issuesByStopId: Record<string, ItineraryIssue[]>;
}

export interface RouteOptimizationPreview {
  canOptimize: boolean;
  originalKm: number;
  optimizedKm: number;
  savedKm: number;
  savedPct: number;
  originalStops: Stop[];
  optimizedStops: Stop[];
}

export function parseTimeToMinutes(raw: unknown): number | null {
  const str = String(raw || '').trim();
  const match = str.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function hasValidCoords(stop: Stop | null | undefined): boolean {
  const lat = Number(stop?.lat);
  const lng = Number(stop?.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/**
 * Resolves a stop's effective view when Rainy-Day Plan B mode is active for its day.
 * Preserves schedule timing, id, and booking metadata while swapping venue/coords/notes.
 */
export function resolveStopForPlanB(stop: Stop, usePlanB: boolean): Stop {
  if (!usePlanB || !stop.planB || !String(stop.planB.name || '').trim()) {
    return stop;
  }
  const pb = stop.planB;
  const nextLat = Number.isFinite(Number(pb.lat)) ? Number(pb.lat) : stop.lat;
  const nextLng = Number.isFinite(Number(pb.lng)) ? Number(pb.lng) : stop.lng;
  return {
    ...stop,
    name: pb.name.trim(),
    category: pb.category || stop.category,
    lat: nextLat,
    lng: nextLng,
    notes: pb.notes !== undefined && pb.notes !== '' ? pb.notes : stop.notes,
    planBActive: true,
  };
}

export function dayHasPlanBStops(day: TripDay | null | undefined): boolean {
  return Boolean(day?.stops?.some((s) => Boolean(s.planB?.name && String(s.planB.name).trim())));
}

export function getEffectiveTripForPlanB(
  trip: Trip | null | undefined,
  planBDayIds: Record<string, boolean>,
): Trip | null | undefined {
  if (!trip) return trip;
  const hasAnyActive = Object.values(planBDayIds).some(Boolean);
  if (!hasAnyActive) return trip;
  return {
    ...trip,
    days: (trip.days || []).map((day) => {
      if (!planBDayIds[day.id]) return day;
      return {
        ...day,
        stops: (day.stops || []).map((stop) => resolveStopForPlanB(stop, true)),
      };
    }),
  };
}

/**
 * 100% offline smart itinerary diagnostics for a single day:
 * 1) Distance & transit time conflict between consecutive stops
 * 2) Clock overlap / out-of-order stop times
 * 3) Optional opening/closing hours (`openTime` / `closeTime`) risk alerts
 */
export function diagnoseDayItinerary(
  stops: ReadonlyArray<Stop> = [],
  realRoutesByLegKey: Record<string, CachedRouteEntry> = {},
): DayDiagnosticResult {
  const issues: ItineraryIssue[] = [];
  const issuesByStopId: Record<string, ItineraryIssue[]> = {};
  let totalKm = 0;

  const pushIssue = (issue: ItineraryIssue): void => {
    issues.push(issue);
    if (!issuesByStopId[issue.stopId]) issuesByStopId[issue.stopId] = [];
    issuesByStopId[issue.stopId].push(issue);
  };

  for (let i = 0; i < stops.length; i += 1) {
    const curr = stops[i];
    const currStart = parseTimeToMinutes(curr.time);
    const currStay = Math.max(0, Number(curr.stayMin) || 0);
    const openMin = parseTimeToMinutes(curr.openTime);
    const closeMin = parseTimeToMinutes(curr.closeTime);

    // 1) Opening / Closing hours check
    if (currStart !== null) {
      if (openMin !== null && currStart < openMin) {
        pushIssue({
          id: `open:${curr.id}`,
          stopId: curr.id,
          severity: 'warn',
          kind: 'before_open',
          openTime: curr.openTime,
          arrivalTime: formatMinutesToTime(currStart),
        });
      }
      if (closeMin !== null) {
        // Handle normal daytime closing hours (closeMin > openMin or no openMin)
        const overnight = openMin !== null && closeMin <= openMin;
        const effectiveClose = overnight ? closeMin + 1440 : closeMin;
        const effectiveStart = overnight && currStart < (openMin ?? 0) ? currStart + 1440 : currStart;
        if (effectiveStart >= effectiveClose) {
          pushIssue({
            id: `close:${curr.id}`,
            stopId: curr.id,
            severity: 'error',
            kind: 'after_close',
            closeTime: curr.closeTime,
            arrivalTime: formatMinutesToTime(currStart),
          });
        } else if (effectiveStart + Math.max(currStay, 20) > effectiveClose || effectiveClose - effectiveStart <= 30) {
          pushIssue({
            id: `nearclose:${curr.id}`,
            stopId: curr.id,
            severity: 'warn',
            kind: 'near_close',
            closeTime: curr.closeTime,
            gapMin: Math.max(0, effectiveClose - effectiveStart),
          });
        }
      }
    }

    // 2) Leg transition & overlap check vs previous stop
    if (i === 0) continue;
    const prev = stops[i - 1];
    const mode = curr.modeFromPrev || 'rail';

    let legKm = 0;
    let transitMin = 0;
    if (hasValidCoords(prev) && hasValidCoords(curr)) {
      const legKey = buildLegCacheKey(
        mode,
        { lat: Number(prev.lat), lng: Number(prev.lng) },
        { lat: Number(curr.lat), lng: Number(curr.lng) },
      );
      const cached = realRoutesByLegKey[legKey];
      legKm = cached
        ? Number(cached.distanceKm)
        : haversineKm([Number(prev.lat), Number(prev.lng)], [Number(curr.lat), Number(curr.lng)]);
      transitMin = cached
        ? Math.max(1, Math.round(Number(cached.durationMin)))
        : estimateTransitMinutes(legKm, mode);
      totalKm += legKm;
    }

    const prevStart = parseTimeToMinutes(prev.time);
    if (prevStart === null || currStart === null) continue;

    const prevStay = Math.max(0, Number(prev.stayMin) || 0);
    const prevDepart = prevStart + prevStay;
    const availableGap = currStart - prevDepart;

    if (currStart < prevStart || availableGap < 0) {
      pushIssue({
        id: `overlap:${prev.id}:${curr.id}`,
        stopId: curr.id,
        prevStopId: prev.id,
        severity: 'error',
        kind: 'overlap',
        gapMin: availableGap,
        needMin: transitMin,
        km: Number(legKm.toFixed(1)),
      });
    } else if (transitMin > 0 && transitMin - availableGap >= 5) {
      const deficit = transitMin - availableGap;
      pushIssue({
        id: `transit:${prev.id}:${curr.id}`,
        stopId: curr.id,
        prevStopId: prev.id,
        severity: deficit >= 25 ? 'error' : 'warn',
        kind: 'transit_conflict',
        gapMin: availableGap,
        needMin: transitMin,
        km: Number(legKm.toFixed(1)),
      });
    }
  }

  let errorCount = 0;
  let warnCount = 0;
  for (const issue of issues) {
    if (issue.severity === 'error') errorCount += 1;
    else warnCount += 1;
  }

  return {
    errorCount,
    warnCount,
    totalKm: Number(totalKm.toFixed(2)),
    issues,
    issuesByStopId,
  };
}

function pathDistanceKm(stops: ReadonlyArray<Stop>): number {
  let sum = 0;
  for (let i = 1; i < stops.length; i += 1) {
    const a = stops[i - 1];
    const b = stops[i];
    if (!hasValidCoords(a) || !hasValidCoords(b)) continue;
    sum += haversineKm([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]);
  }
  return sum;
}

function runTwoOptFixedEndpoints(initial: Stop[]): Stop[] {
  const route = [...initial];
  const n = route.length;
  if (n < 4) return route;

  let improved = true;
  let iterations = 0;
  const maxIterations = 400;

  while (improved && iterations < maxIterations) {
    improved = false;
    iterations += 1;

    // Endpoints index 0 and index n-1 remain locked!
    // We reverse subsegment [i .. k] where 1 <= i < k <= n - 2.
    for (let i = 1; i <= n - 3; i += 1) {
      for (let k = i + 1; k <= n - 2; k += 1) {
        const a = route[i - 1];
        const b = route[i];
        const c = route[k];
        const d = route[k + 1];
        if (!hasValidCoords(a) || !hasValidCoords(b) || !hasValidCoords(c) || !hasValidCoords(d)) {
          continue;
        }
        const currDist =
          haversineKm([Number(a.lat), Number(a.lng)], [Number(b.lat), Number(b.lng)]) +
          haversineKm([Number(c.lat), Number(c.lng)], [Number(d.lat), Number(d.lng)]);
        const nextDist =
          haversineKm([Number(a.lat), Number(a.lng)], [Number(c.lat), Number(c.lng)]) +
          haversineKm([Number(b.lat), Number(b.lng)], [Number(d.lat), Number(d.lng)]);

        if (nextDist + 1e-4 < currDist) {
          let lo = i;
          let hi = k;
          while (lo < hi) {
            const tmp = route[lo];
            route[lo] = route[hi];
            route[hi] = tmp;
            lo += 1;
            hi -= 1;
          }
          improved = true;
        }
      }
    }
  }

  return route;
}

function buildNearestNeighborSeed(stops: Stop[]): Stop[] {
  const n = stops.length;
  if (n < 4) return [...stops];
  const start = stops[0];
  const end = stops[n - 1];
  const pool = stops.slice(1, n - 1);
  const ordered: Stop[] = [start];

  while (pool.length > 0) {
    const last = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < pool.length; i += 1) {
      const cand = pool[i];
      if (!hasValidCoords(last) || !hasValidCoords(cand)) continue;
      const d = haversineKm([Number(last.lat), Number(last.lng)], [Number(cand.lat), Number(cand.lng)]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    ordered.push(pool.splice(bestIdx, 1)[0]);
  }
  ordered.push(end);
  return ordered;
}

/**
 * Single-day 2-opt TSP route optimizer with locked start (index 0) and end (index n-1).
 * Evaluates both in-place 2-opt and nearest-neighbor + 2-opt, picking the shorter path.
 */
export function optimizeDayRoute2Opt(stops: ReadonlyArray<Stop> = []): RouteOptimizationPreview {
  const originalStops = [...stops];
  const originalKm = Number(pathDistanceKm(originalStops).toFixed(2));

  if (originalStops.length < 4 || !originalStops.every(hasValidCoords)) {
    return {
      canOptimize: false,
      originalKm,
      optimizedKm: originalKm,
      savedKm: 0,
      savedPct: 0,
      originalStops,
      optimizedStops: originalStops,
    };
  }

  const candA = runTwoOptFixedEndpoints(originalStops);
  const candB = runTwoOptFixedEndpoints(buildNearestNeighborSeed(originalStops));
  const kmA = pathDistanceKm(candA);
  const kmB = pathDistanceKm(candB);
  const best = kmB + 1e-4 < kmA ? candB : candA;
  const bestKm = Math.min(kmA, kmB);

  const savedKm = Math.max(0, Number((originalKm - bestKm).toFixed(2)));
  const savedPct = originalKm > 0 ? Math.round((savedKm / originalKm) * 100) : 0;
  const orderChanged = best.some((st, idx) => st.id !== originalStops[idx].id);

  return {
    canOptimize: orderChanged && savedKm >= 0.05,
    originalKm,
    optimizedKm: Number(bestKm.toFixed(2)),
    savedKm,
    savedPct,
    originalStops,
    optimizedStops: orderChanged && savedKm >= 0.05 ? best : originalStops,
  };
}
