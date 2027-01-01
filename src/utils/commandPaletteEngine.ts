import type { AirportRecord } from '../services/airportService';
import type { CountryDirectoryEntry } from '../services/destinationGuideService';
import type { ActiveTabId, LangCode, Stop, Trip } from '../types/travel';
import { CURRENCY_CODES, CURRENCY_META, convertCurrency, type FxRatesMap } from './currency';
import { pickLocalized } from './i18n';

export interface ParsedCurrencyCalc {
  amount: number;
  from: string;
  targets: Array<{ code: string; value: number; symbol: string }>;
}

const SYMBOL_TO_CODE: Record<string, string> = {
  '¥': 'JPY',
  '￥': 'JPY',
  '€': 'EUR',
  '£': 'GBP',
  '₩': 'KRW',
  '฿': 'THB',
  '₫': 'VND',
  '₱': 'PHP',
  '$': 'USD',
  'hk$': 'HKD',
  'nt$': 'TWD',
  'us$': 'USD',
  's$': 'SGD',
  'a$': 'AUD',
  'c$': 'CAD',
  'nz$': 'NZD',
};

const VALID_CODE_SET = new Set(CURRENCY_CODES);

/**
 * Parses quick currency conversion expressions inside the Command Palette:
 * Examples:
 * - "5000 JPY"
 * - "120 EUR to HKD"
 * - "¥3500"
 * - "HK$200 -> JPY"
 * - "85000 KRW"
 */
export function parseCurrencyExpression(
  rawQuery: string,
  ratesFromHkd: FxRatesMap,
  baseCurrency = 'HKD',
): ParsedCurrencyCalc | null {
  const q = String(rawQuery || '').trim();
  if (!q || q.length > 48) return null;

  let amount = NaN;
  let from = '';
  let explicitTo = '';

  // Pattern 1: Prefix symbol like "¥3500", "HK$200", "$49.50 to JPY"
  const prefixMatch = q.match(
    /^(hk\$|nt\$|us\$|s\$|a\$|c\$|nz\$|[¥￥€£₩฿₫₱$])\s*([\d,]+(?:\.\d+)?)\s*(?:(?:to|in|->|=>|=)\s*([a-z]{3}))?$/i,
  );
  if (prefixMatch) {
    const sym = prefixMatch[1].toLowerCase();
    from = SYMBOL_TO_CODE[sym] || '';
    amount = Number(prefixMatch[2].replace(/,/g, ''));
    explicitTo = (prefixMatch[3] || '').toUpperCase();
  } else {
    // Pattern 2: "5000 JPY", "120.5 EUR to USD", "5000JPY"
    const codeMatch = q.match(
      /^([\d,]+(?:\.\d+)?)\s*([a-z]{3})(?:\s*(?:to|in|->|=>|=)\s*([a-z]{3}))?$/i,
    );
    if (codeMatch) {
      amount = Number(codeMatch[1].replace(/,/g, ''));
      from = codeMatch[2].toUpperCase();
      explicitTo = (codeMatch[3] || '').toUpperCase();
    }
  }

  if (!Number.isFinite(amount) || amount <= 0 || !VALID_CODE_SET.has(from)) {
    return null;
  }

  const targetCodes: string[] = [];
  const pushUnique = (code: string): void => {
    if (code && code !== from && VALID_CODE_SET.has(code) && !targetCodes.includes(code)) {
      targetCodes.push(code);
    }
  };

  if (explicitTo && VALID_CODE_SET.has(explicitTo)) {
    pushUnique(explicitTo);
  }
  pushUnique(baseCurrency.toUpperCase());
  pushUnique('HKD');
  pushUnique('JPY');
  pushUnique('USD');
  pushUnique('EUR');

  const targets = targetCodes.slice(0, 4).map((code) => ({
    code,
    value: convertCurrency(amount, from, code, ratesFromHkd),
    symbol: CURRENCY_META[code]?.symbol || `${code} `,
  }));

  if (targets.length === 0) return null;
  return { amount, from, targets };
}

export type CommandItemKind = 'action' | 'nav' | 'stop' | 'trip' | 'airport' | 'country';

export interface CommandSearchItem {
  id: string;
  kind: CommandItemKind;
  title: string;
  subtitle?: string;
  badge?: string;
  keywords?: string;
  tab?: ActiveTabId;
  actionId?: string;
  tripId?: string;
  stopId?: string;
  dayIndex?: number;
  lat?: number;
  lng?: number;
  airportCode?: string;
  countryCode?: string;
}

export interface BuildCommandResultsInput {
  query: string;
  lang: LangCode;
  activeTrip: Trip | null | undefined;
  trips: Trip[];
  navAndActionItems: CommandSearchItem[];
  airports?: AirportRecord[];
  countries?: CountryDirectoryEntry[];
  limit?: number;
}

export function searchCommandPaletteItems({
  query,
  lang,
  activeTrip,
  trips,
  navAndActionItems,
  airports = [],
  countries = [],
  limit = 24,
}: BuildCommandResultsInput): CommandSearchItem[] {
  const q = String(query || '').trim().toLowerCase();
  const scored: Array<{ score: number; item: CommandSearchItem }> = [];

  const pushMatch = (item: CommandSearchItem, fields: Array<string | undefined>, baseBoost = 0): void => {
    if (!q) {
      scored.push({ score: baseBoost, item });
      return;
    }
    let best = -1;
    for (let i = 0; i < fields.length; i += 1) {
      const f = String(fields[i] || '').toLowerCase();
      if (!f) continue;
      if (f === q) best = Math.max(best, 100 - i * 8);
      else if (f.startsWith(q)) best = Math.max(best, 82 - i * 8);
      else if (f.includes(q)) best = Math.max(best, 58 - i * 6);
    }
    if (best > 0) {
      scored.push({ score: best + baseBoost, item });
    }
  };

  // 1) Navigation & Actions
  for (const item of navAndActionItems) {
    pushMatch(item, [item.title, item.subtitle, item.badge, item.keywords], 14);
  }

  // 2) Active Trip Stops
  const days = activeTrip?.days || [];
  days.forEach((day, dIdx) => {
    (day.stops || []).forEach((stop: Stop) => {
      const name = pickLocalized(stop.name, lang) || '';
      const item: CommandSearchItem = {
        id: `stop:${stop.id}`,
        kind: 'stop',
        title: name,
        subtitle: `Day ${dIdx + 1}${stop.time ? ` · ${stop.time}` : ''}${stop.notes ? ` · ${stop.notes.slice(0, 42)}` : ''}`,
        badge: `D${dIdx + 1}`,
        stopId: stop.id,
        dayIndex: dIdx,
        lat: stop.lat,
        lng: stop.lng,
      };
      pushMatch(item, [name, stop.notes, stop.highlights, stop.category, `day ${dIdx + 1}`], q ? 18 : 6);
    });
  });

  // 3) Trips
  for (const tr of trips) {
    if (tr.id === activeTrip?.id && !q) continue;
    const item: CommandSearchItem = {
      id: `trip:${tr.id}`,
      kind: 'trip',
      title: tr.title,
      subtitle: `${(tr.country || 'JP').toUpperCase()} · ${tr.days?.length || 0}D`,
      badge: (tr.country || 'JP').toUpperCase(),
      tripId: tr.id,
    };
    pushMatch(item, [tr.title, tr.region, tr.country], q ? 12 : 2);
  }

  // Only search 5,341 airports and 203 countries when user types at least 2 chars
  if (q.length >= 2) {
    let airportHits = 0;
    for (const ap of airports) {
      if (airportHits >= 8 && q.length < 3) break;
      const iata = (ap.iata || '').toLowerCase();
      const name = (ap.name || '').toLowerCase();
      const city = (ap.city || '').toLowerCase();
      const country = (ap.country || '').toLowerCase();
      const blob = (ap.searchBlob || '').toLowerCase();
      if (iata === q || iata.startsWith(q) || name.includes(q) || city.includes(q) || blob.includes(q)) {
        const boost = iata === q ? 45 : iata.startsWith(q) ? 26 : ap.size === 'L' ? 8 : 0;
        const item: CommandSearchItem = {
          id: `airport:${ap.iata}`,
          kind: 'airport',
          title: `${ap.iata} · ${ap.name}`,
          subtitle: `${ap.city}${ap.country ? `, ${ap.country}` : ''}`,
          badge: ap.iata,
          airportCode: ap.iata,
        };
        pushMatch(item, [ap.iata, ap.name, ap.city, country, ap.alias], boost);
        airportHits += 1;
      }
    }

    for (const c of countries) {
      const code = (c.code || '').toLowerCase();
      const display = (c.displayName || c.name || '').toLowerCase();
      const blob = (c.searchBlob || '').toLowerCase();
      if (code === q || display.includes(q) || blob.includes(q)) {
        const item: CommandSearchItem = {
          id: `country:${c.code}`,
          kind: 'country',
          title: `${c.flag} ${c.displayName || c.name}`,
          subtitle: c.name !== c.displayName ? c.name : c.code,
          badge: c.code,
          countryCode: c.code,
        };
        pushMatch(item, [c.code, c.displayName, c.name, c.zh], code === q ? 42 : 10);
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}
