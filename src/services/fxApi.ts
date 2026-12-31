import { CURRENCY_CODES, DEFAULT_FX_FROM_HKD } from '../utils/currency';
import { createTimeoutController } from '../utils/http';
import type { FxState } from '../types/travel';

export interface FxRatesCachePayload {
  rates: Record<string, number>;
  fetchedAt: number;
  date: string;
  source: string;
  live?: boolean;
}

export interface FxFetchResult extends FxState {
  rates: Record<string, number>;
  fetchedAt: number;
  date: string;
  source: string;
  live: boolean;
}

interface OpenErApiResponse {
  rates?: Record<string, number>;
}

interface JsDelivrCurrencyResponse {
  date?: string;
  hkd?: Record<string, number>;
}

interface FrankfurterApiResponse {
  date?: string;
  rates?: Record<string, number>;
}

const FX_CACHE_KEY = 'jp_travel_fx_cache_v2';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const FRANKFURTER_ECB_SYMBOLS = [
  'JPY', 'CNY', 'KRW', 'USD', 'EUR', 'GBP',
  'THB', 'SGD', 'MYR', 'IDR', 'PHP', 'AUD', 'NZD', 'CAD', 'CHF', 'TRY', 'ISK',
];

function buildRatesMap(
  rawMap: Record<string, unknown> | null | undefined,
  lowerKeys = false,
): Record<string, number> {
  const out: Record<string, number> = { HKD: 1 };
  const defaults = DEFAULT_FX_FROM_HKD as Record<string, number>;
  for (const code of CURRENCY_CODES) {
    if (code === 'HKD') continue;
    const key = lowerKeys ? code.toLowerCase() : code;
    const val = Number(rawMap?.[key]);
    out[code] = Number.isFinite(val) && val > 0 ? val : defaults[code];
  }
  return out;
}

export function readCachedFx(): FxRatesCachePayload | null {
  try {
    const raw = localStorage.getItem(FX_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FxRatesCachePayload> | null;
    if (!parsed || !parsed.rates) return null;
    return parsed as FxRatesCachePayload;
  } catch {
    return null;
  }
}

export async function fetchLiveFxFromHkd(forceRefresh = false): Promise<FxFetchResult> {
  const cached = readCachedFx();
  const hasAllCodes = Boolean(
    cached?.rates && CURRENCY_CODES.every((c) => Number(cached.rates[c]) > 0),
  );
  if (!forceRefresh && cached && hasAllCodes && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { ...cached, live: true };
  }

  // Primary: Open ER-API (CORS-enabled, reliable HKD base, covers 160+ currencies)
  {
    const { signal, cleanup } = createTimeoutController(null, 7000);
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/HKD', { signal });
      if (res.ok) {
        const data = (await res.json()) as OpenErApiResponse;
        if (data?.rates?.JPY) {
          const payload: FxRatesCachePayload = {
            rates: buildRatesMap(data.rates, false),
            fetchedAt: Date.now(),
            date: new Date().toISOString().slice(0, 10),
            source: 'Open ER-API',
          };
          localStorage.setItem(FX_CACHE_KEY, JSON.stringify(payload));
          return { ...payload, live: true };
        }
      }
    } catch {
      // Fallback to jsDelivr currency-api
    } finally {
      cleanup();
    }
  }

  // Secondary: jsDelivr currency-api CDN
  {
    const { signal, cleanup } = createTimeoutController(null, 7000);
    try {
      const res2 = await fetch(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/hkd.json',
        { signal },
      );
      if (res2.ok) {
        const data2 = (await res2.json()) as JsDelivrCurrencyResponse;
        const r = data2?.hkd;
        if (r?.jpy) {
          const payload: FxRatesCachePayload = {
            rates: buildRatesMap(r, true),
            fetchedAt: Date.now(),
            date: data2.date || new Date().toISOString().slice(0, 10),
            source: 'Currency-API (CDN)',
          };
          localStorage.setItem(FX_CACHE_KEY, JSON.stringify(payload));
          return { ...payload, live: true };
        }
      }
    } catch {
      // Fallback to Frankfurter ECB API
    } finally {
      cleanup();
    }
  }

  // Third fallback: Frankfurter API (open-source, official ECB rates; non-ECB currencies use defaults)
  {
    const { signal, cleanup } = createTimeoutController(null, 7000);
    try {
      const res3 = await fetch(
        `https://api.frankfurter.dev/v1/latest?base=HKD&symbols=${FRANKFURTER_ECB_SYMBOLS.join(',')}`,
        { signal },
      );
      if (res3.ok) {
        const data3 = (await res3.json()) as FrankfurterApiResponse;
        if (data3?.rates?.JPY) {
          const payload: FxRatesCachePayload = {
            rates: buildRatesMap(data3.rates, false),
            fetchedAt: Date.now(),
            date: data3.date || new Date().toISOString().slice(0, 10),
            source: 'Frankfurter (ECB)',
          };
          localStorage.setItem(FX_CACHE_KEY, JSON.stringify(payload));
          return { ...payload, live: true };
        }
      }
    } catch {
      // Offline fallback
    } finally {
      cleanup();
    }
  }

  if (cached) {
    return { ...cached, rates: buildRatesMap(cached.rates, false), live: false };
  }
  return {
    rates: { ...(DEFAULT_FX_FROM_HKD as Record<string, number>) },
    fetchedAt: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    source: 'Offline Fallback',
    live: false,
  };
}
