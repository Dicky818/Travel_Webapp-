import type { FlightRecord, Stop, Trip, TripDay } from '../types/travel';
import { parseTimeToMinutes } from './itineraryDiagnostics';

export type NowTripPhase = 'in_trip' | 'pre_trip' | 'post_trip' | 'undated';

export interface NowModeDaySummary {
  dayIndex: number;
  day: TripDay;
  dateStr: string;
}

export interface NowModeState {
  phase: NowTripPhase;
  todayStr: string;
  nowMinutes: number;
  activeDayIndex: number;
  daysUntilStart: number;
  daysSinceEnd: number;
  isSimulating: boolean;
  daySummaries: NowModeDaySummary[];
  currentStop: Stop | null;
  currentStopIndex: number;
  nextStop: Stop | null;
  nextStopIndex: number;
  minutesToNextStop: number | null;
  minutesRemainingAtCurrent: number | null;
  completedCount: number;
  totalStops: number;
  progressPct: number;
  todayFlights: FlightRecord[];
}

export function formatLocalDateYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToYmd(ymd: string, offsetDays: number): string {
  const match = String(ymd || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + offsetDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffYmdDays(fromYmd: string, toYmd: string): number {
  const a = fromYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const b = toYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!a || !b) return 0;
  const msA = Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const msB = Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  return Math.round((msB - msA) / 86_400_000);
}

export function computeNowModeState(
  trip: Trip | null | undefined,
  options?: {
    now?: Date;
    simulatedDayIndex?: number | null;
    simulatedMinutes?: number | null;
  },
): NowModeState {
  const now = options?.now ?? new Date();
  const todayStr = formatLocalDateYmd(now);
  const realNowMin = now.getHours() * 60 + now.getMinutes();
  const days = trip?.days || [];
  const startDate = String(trip?.startDate || '').trim();

  const daySummaries: NowModeDaySummary[] = days.map((day, idx) => ({
    dayIndex: idx,
    day,
    dateStr: day.date || (startDate ? addDaysToYmd(startDate, idx) : ''),
  }));

  let phase: NowTripPhase = 'undated';
  let matchedDayIdx = -1;
  let daysUntilStart = 0;
  let daysSinceEnd = 0;

  if (daySummaries.length > 0 && daySummaries[0].dateStr) {
    const firstDate = daySummaries[0].dateStr;
    const lastDate = daySummaries[daySummaries.length - 1].dateStr || firstDate;

    const exactIdx = daySummaries.findIndex((d) => d.dateStr === todayStr);
    if (exactIdx >= 0) {
      phase = 'in_trip';
      matchedDayIdx = exactIdx;
    } else if (todayStr < firstDate) {
      phase = 'pre_trip';
      daysUntilStart = Math.max(1, diffYmdDays(todayStr, firstDate));
    } else if (todayStr > lastDate) {
      phase = 'post_trip';
      daysSinceEnd = Math.max(1, diffYmdDays(lastDate, todayStr));
    } else {
      phase = 'in_trip';
      matchedDayIdx = Math.max(
        0,
        Math.min(daySummaries.length - 1, diffYmdDays(firstDate, todayStr)),
      );
    }
  }

  const hasSimDay =
    typeof options?.simulatedDayIndex === 'number' &&
    options.simulatedDayIndex >= 0 &&
    options.simulatedDayIndex < daySummaries.length;

  const isSimulating = phase !== 'in_trip' || hasSimDay;
  const activeDayIndex = hasSimDay
    ? (options!.simulatedDayIndex as number)
    : matchedDayIdx >= 0
      ? matchedDayIdx
      : 0;

  const activeSummary = daySummaries[activeDayIndex] || null;
  const stops = activeSummary?.day?.stops || [];

  // During simulation preview, default clock to 11:15 if user hasn't picked a time
  const nowMinutes =
    typeof options?.simulatedMinutes === 'number'
      ? options.simulatedMinutes
      : isSimulating
        ? 11 * 60 + 15
        : realNowMin;

  let currentStop: Stop | null = null;
  let currentStopIndex = -1;
  let nextStop: Stop | null = null;
  let nextStopIndex = -1;
  let completedCount = 0;

  for (let i = 0; i < stops.length; i += 1) {
    const st = stops[i];
    const startMin = parseTimeToMinutes(st.time);
    const stayMin = Math.max(15, Number(st.stayMin) || 60);
    if (startMin === null) continue;
    const endMin = startMin + stayMin;

    if (nowMinutes >= endMin) {
      completedCount += 1;
    } else if (nowMinutes >= startMin && nowMinutes < endMin && !currentStop) {
      currentStop = st;
      currentStopIndex = i;
    } else if (nowMinutes < startMin && !nextStop) {
      nextStop = st;
      nextStopIndex = i;
    }
  }

  // If no stop is explicitly active right now, show the upcoming stop; if all done, show last stop as completed
  const totalStops = stops.length;
  const progressPct =
    totalStops > 0
      ? Math.min(100, Math.round(((completedCount + (currentStop ? 0.5 : 0)) / totalStops) * 100))
      : 0;

  let minutesToNextStop: number | null = null;
  if (nextStop) {
    const nextStart = parseTimeToMinutes(nextStop.time);
    if (nextStart !== null) {
      minutesToNextStop = Math.max(0, nextStart - nowMinutes);
    }
  }

  let minutesRemainingAtCurrent: number | null = null;
  if (currentStop) {
    const curStart = parseTimeToMinutes(currentStop.time);
    if (curStart !== null) {
      minutesRemainingAtCurrent = Math.max(
        0,
        curStart + Math.max(15, Number(currentStop.stayMin) || 60) - nowMinutes,
      );
    }
  }

  const activeDateStr = activeSummary?.dateStr || '';
  const todayFlights = (trip?.flights || []).filter(
    (fl) => activeDateStr && String(fl.date || '').trim() === activeDateStr,
  );

  return {
    phase,
    todayStr,
    nowMinutes,
    activeDayIndex,
    daysUntilStart,
    daysSinceEnd,
    isSimulating,
    daySummaries,
    currentStop,
    currentStopIndex,
    nextStop,
    nextStopIndex,
    minutesToNextStop,
    minutesRemainingAtCurrent,
    completedCount,
    totalStops,
    progressPct,
    todayFlights,
  };
}

export function buildWalkingNavLinks(stop: Stop | null | undefined): {
  googleMapsUrl: string;
  appleMapsUrl: string;
} | null {
  const lat = Number(stop?.lat);
  const lng = Number(stop?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const dest = `${lat},${lng}`;
  return {
    googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=walking`,
    appleMapsUrl: `https://maps.apple.com/?daddr=${encodeURIComponent(dest)}&dirflg=w`,
  };
}
