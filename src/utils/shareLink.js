const SHARE_PREFIX = '#share=';

function uint8ToBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(bin);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(b64url) {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function compressUtf8(text) {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'function') {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(raw);
    writer.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  const { deflateSync } = await import('fflate');
  return deflateSync(raw, { level: 9 });
}

async function decompressUtf8(bytes) {
  if (typeof DecompressionStream === 'function') {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder('utf-8').decode(buf);
  }
  const { inflateSync } = await import('fflate');
  return new TextDecoder('utf-8').decode(inflateSync(bytes));
}

export function stripTripForShare(trip) {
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
      const { receiptMediaId: _drop, ...rest } = ex || {};
      return rest;
    }),
    packing: Array.isArray(trip.packing) ? trip.packing : [],
    snapshots: [],
  };
}

export async function encodeTripToShareHash(trip) {
  const cleanTrip = stripTripForShare(trip);
  if (!cleanTrip) throw new Error('Invalid trip');
  const json = JSON.stringify({ v: 1, trip: cleanTrip });
  const compressed = await compressUtf8(json);
  return `${SHARE_PREFIX}${uint8ToBase64Url(compressed)}`;
}

export async function decodeTripFromShareHash(hash) {
  const rawHash = String(hash || '');
  if (!rawHash.startsWith(SHARE_PREFIX)) return null;
  const payload = rawHash.slice(SHARE_PREFIX.length).trim();
  if (!payload) return null;
  try {
    const bytes = base64UrlToUint8(payload);
    const json = await decompressUtf8(bytes);
    const parsed = JSON.parse(json);
    const trip = parsed?.trip || parsed;
    if (!trip || !Array.isArray(trip.days)) return null;
    return stripTripForShare(trip);
  } catch {
    return null;
  }
}
