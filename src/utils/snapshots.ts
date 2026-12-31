import type { Trip, TripDay, TripSnapshot, TripSnapshotPayload } from '../types/travel';
import { computeExpenseSummary } from './expenses';

export interface SnapshotDiff {
  addedStops: string[];
  removedStops: string[];
  daysDelta: number;
  spendDeltaHkd: number;
  packingDelta: number;
  oldStopCount: number;
  currStopCount: number;
}

function cloneTripPayload(trip: Partial<Trip>): TripSnapshotPayload {
  return JSON.parse(
    JSON.stringify({
      title: trip.title,
      region: trip.region,
      startDate: trip.startDate,
      budgetHkd: trip.budgetHkd,
      members: trip.members || [],
      days: trip.days || [],
      wishlist: trip.wishlist || [],
      importedTracks: trip.importedTracks || [],
      photoFootprints: trip.photoFootprints || [],
      flights: trip.flights || [],
      stamps: trip.stamps || [],
      expenses: trip.expenses || [],
      packing: trip.packing || [],
    }),
  ) as TripSnapshotPayload;
}

export function createTripSnapshot(
  trip: Partial<Trip>,
  label: string = '',
  auto: boolean = false,
): TripSnapshot {
  const payload = cloneTripPayload(trip);
  const stopCount = payload.days.reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    label: label?.trim() || `Snapshot (${stopCount} stops)`,
    auto: Boolean(auto),
    payload,
  };
}

function flattenStopNames(days: ReadonlyArray<TripDay> = []): string[] {
  const names: string[] = [];
  for (const d of days) {
    for (const s of d.stops || []) {
      names.push(typeof s.name === 'string' ? s.name : s.name?.['zh-HK'] || s.name?.en || s.id);
    }
  }
  return names;
}

export function diffSnapshots(
  snapshotPayload: Partial<TripSnapshotPayload> | null | undefined,
  currentTrip: Partial<Trip> | null | undefined,
  ratesFromHkd: Record<string, number> = {},
): SnapshotDiff {
  const oldStops = flattenStopNames(snapshotPayload?.days || []);
  const currStops = flattenStopNames(currentTrip?.days || []);

  const oldSet = new Set(oldStops);
  const currSet = new Set(currStops);

  const addedStops = currStops.filter((name) => !oldSet.has(name));
  const removedStops = oldStops.filter((name) => !currSet.has(name));

  const oldSpend = computeExpenseSummary(
    snapshotPayload?.expenses || [],
    snapshotPayload?.members || [],
    ratesFromHkd,
  ).totalHkd;
  const currSpend = computeExpenseSummary(
    currentTrip?.expenses || [],
    currentTrip?.members || [],
    ratesFromHkd,
  ).totalHkd;

  const daysDelta = (currentTrip?.days?.length || 0) - (snapshotPayload?.days?.length || 0);
  const spendDeltaHkd = Number((currSpend - oldSpend).toFixed(2));
  const packingDelta =
    (currentTrip?.packing?.length || 0) - (snapshotPayload?.packing?.length || 0);

  return {
    addedStops,
    removedStops,
    daysDelta,
    spendDeltaHkd,
    packingDelta,
    oldStopCount: oldStops.length,
    currStopCount: currStops.length,
  };
}
