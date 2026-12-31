import type {
  AccommodationRecord,
  ExpenseRecord,
  FlightRecord,
  ImportedTrack,
  PackingItem,
  Trip,
  TripDay,
  TripSnapshot,
  WishlistItem,
} from '../types/travel';

const SHARE_PREFIX = '#share=';

export type SharedExpenseRecord = Omit<ExpenseRecord, 'receiptMediaId'>;

export interface SharedTripPayload {
  title: string;
  country: string;
  defaultCurrency: string;
  region: string;
  startDate: string;
  budgetHkd: number;
  members: string[];
  flights: FlightRecord[];
  accommodations: AccommodationRecord[];
  days: TripDay[];
  wishlist: WishlistItem[];
  importedTracks: ImportedTrack[];
  expenses: SharedExpenseRecord[];
  packing: PackingItem[];
  snapshots: TripSnapshot[];
}

function uint8ToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(bin);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function compressUtf8(text: string): Promise<Uint8Array> {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'function') {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    void writer.write(raw);
    void writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  const { deflateSync } = await import('fflate');
  return deflateSync(raw, { level: 9 });
}

async function decompressUtf8(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  if (typeof DecompressionStream === 'function') {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    void writer.write(bytes);
    void writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder('utf-8').decode(buf);
  }
  const { inflateSync } = await import('fflate');
  return new TextDecoder('utf-8').decode(inflateSync(bytes));
}

export function stripTripForShare(trip: Partial<Trip> | null | undefined): SharedTripPayload | null {
  if (!trip || typeof trip !== 'object') return null;
  return {
    title: trip.title || 'Shared Trip',
    country: trip.country || 'JP',
    defaultCurrency: trip.defaultCurrency || 'JPY',
    region: trip.region || '',
    startDate: trip.startDate || '',
    budgetHkd: Number(trip.budgetHkd) || 0,
    members: Array.isArray(trip.members) ? trip.members : ['Me'],
    flights: Array.isArray(trip.flights) ? trip.flights : [],
    accommodations: Array.isArray(trip.accommodations) ? trip.accommodations : [],
    days: Array.isArray(trip.days) ? trip.days : [],
    wishlist: Array.isArray(trip.wishlist) ? trip.wishlist : [],
    importedTracks: Array.isArray(trip.importedTracks) ? trip.importedTracks : [],
    expenses: (Array.isArray(trip.expenses) ? trip.expenses : []).map((ex) => {
      const { receiptMediaId: _drop, ...rest } = ex || ({} as ExpenseRecord);
      return rest;
    }),
    packing: Array.isArray(trip.packing) ? trip.packing : [],
    snapshots: [],
  };
}

export async function encodeTripToShareHash(trip: Partial<Trip> | null | undefined): Promise<string> {
  const cleanTrip = stripTripForShare(trip);
  if (!cleanTrip) throw new Error('Invalid trip');
  const json = JSON.stringify({ v: 1, trip: cleanTrip });
  const compressed = await compressUtf8(json);
  return `${SHARE_PREFIX}${uint8ToBase64Url(compressed)}`;
}

export async function decodeTripFromShareHash(
  hash: string | null | undefined,
): Promise<SharedTripPayload | null> {
  const rawHash = String(hash || '');
  if (!rawHash.startsWith(SHARE_PREFIX)) return null;
  const payload = rawHash.slice(SHARE_PREFIX.length).trim();
  if (!payload) return null;
  try {
    const bytes = base64UrlToUint8(payload);
    const json = await decompressUtf8(bytes);
    const parsed: unknown = JSON.parse(json);
    const candidate =
      parsed && typeof parsed === 'object' && 'trip' in parsed && (parsed as { trip?: unknown }).trip
        ? (parsed as { trip: unknown }).trip
        : parsed;
    if (!candidate || typeof candidate !== 'object' || !Array.isArray((candidate as Partial<Trip>).days)) {
      return null;
    }
    return stripTripForShare(candidate as Partial<Trip>);
  } catch {
    return null;
  }
}
