import type { ActiveTabId } from '../types/travel';

export const VALID_URL_TABS: readonly ActiveTabId[] = [
  'itinerary',
  'now',
  'aviation',
  'guide',
  'gourmet',
  'expenses',
  'passport',
  'packing',
  'tools',
  'rail',
  'summary',
] as const;

export interface UrlQueryState {
  tripId?: string;
  tab?: ActiveTabId;
  /** -1 represents all days; 0-based index when a specific day=1..N is requested */
  dayIndex?: number;
  country?: string;
  airport?: string;
  openVault?: boolean;
  shareTitle?: string;
  shareText?: string;
  shareUrl?: string;
}

export function isValidUrlTab(raw: unknown): raw is ActiveTabId {
  return typeof raw === 'string' && (VALID_URL_TABS as readonly string[]).includes(raw);
}

export function parseUrlQueryState(search: string): UrlQueryState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const out: UrlQueryState = {};

  const tripId = (params.get('trip') || '').trim();
  if (tripId) out.tripId = tripId;

  const rawTab = (params.get('tab') || '').trim().toLowerCase();
  if (isValidUrlTab(rawTab)) out.tab = rawTab;

  const rawDay = (params.get('day') || '').trim().toLowerCase();
  if (rawDay === 'all') {
    out.dayIndex = -1;
  } else if (/^\d+$/.test(rawDay)) {
    const parsedDay = Number.parseInt(rawDay, 10);
    if (parsedDay >= 1 && parsedDay <= 99) {
      out.dayIndex = parsedDay - 1;
    }
  }

  const rawCountry = (params.get('country') || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(rawCountry)) {
    out.country = rawCountry;
  }

  const rawAirport = (params.get('airport') || '').trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(rawAirport)) {
    out.airport = rawAirport;
  }

  if (params.get('vault') === '1' || params.get('vault') === 'true') {
    out.openVault = true;
  }

  const shareTitle = (params.get('share_title') || '').trim();
  const shareText = (params.get('share_text') || '').trim();
  const shareUrl = (params.get('share_url') || '').trim();
  if (shareTitle) out.shareTitle = shareTitle;
  if (shareText) out.shareText = shareText;
  if (shareUrl) out.shareUrl = shareUrl;

  return out;
}

export interface BuildUrlQueryInput {
  tripId?: string;
  tab?: ActiveTabId;
  dayIndex?: number;
  country?: string;
  airport?: string;
  clearShareTarget?: boolean;
}

/**
 * Updates only query-string deep-link parameters while 100% preserving pathname and #hash
 * (including `#share=...` trip import links).
 */
export function buildUrlWithQueryState(currentHref: string, next: BuildUrlQueryInput): string {
  const url = new URL(currentHref, 'https://localhost/');
  const params = url.searchParams;

  if (next.tripId !== undefined) {
    if (next.tripId) params.set('trip', next.tripId);
    else params.delete('trip');
  }

  if (next.tab !== undefined) {
    if (next.tab && next.tab !== 'itinerary') params.set('tab', next.tab);
    else params.delete('tab');
  }

  if (next.dayIndex !== undefined) {
    if (next.dayIndex >= 0) params.set('day', String(next.dayIndex + 1));
    else params.delete('day');
  }

  if (next.country !== undefined) {
    const clean = next.country.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(clean) && next.tab === 'guide') params.set('country', clean);
    else params.delete('country');
  }

  if (next.airport !== undefined) {
    const clean = next.airport.trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(clean) && next.tab === 'aviation') params.set('airport', clean);
    else params.delete('airport');
  }

  if (next.clearShareTarget) {
    params.delete('share_title');
    params.delete('share_text');
    params.delete('share_url');
  }

  const qs = params.toString();
  return `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`;
}
