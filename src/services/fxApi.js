import { DEFAULT_FX_FROM_HKD } from '../utils/currency';

const FX_CACHE_KEY = 'jp_travel_fx_cache_v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

export function readCachedFx() {
  try {
    const raw = localStorage.getItem(FX_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.rates) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchLiveFxFromHkd(forceRefresh = false) {
  const cached = readCachedFx();
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { ...cached, live: true };
  }

  // Primary: Open ER-API (CORS-enabled, reliable HKD base)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/HKD', {
      signal: AbortSignal.timeout(7000),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.rates?.JPY) {
        const payload = {
          rates: {
            HKD: 1,
            JPY: data.rates.JPY,
            TWD: data.rates.TWD || DEFAULT_FX_FROM_HKD.TWD,
            CNY: data.rates.CNY || DEFAULT_FX_FROM_HKD.CNY,
            KRW: data.rates.KRW || DEFAULT_FX_FROM_HKD.KRW,
            USD: data.rates.USD || DEFAULT_FX_FROM_HKD.USD,
            EUR: data.rates.EUR || DEFAULT_FX_FROM_HKD.EUR,
            GBP: data.rates.GBP || DEFAULT_FX_FROM_HKD.GBP,
          },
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
  }

  try {
    const res2 = await fetch(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/hkd.json',
      { signal: AbortSignal.timeout(7000) },
    );
    if (res2.ok) {
      const data2 = await res2.json();
      const r = data2?.hkd;
      if (r?.jpy) {
        const payload = {
          rates: {
            HKD: 1,
            JPY: r.jpy,
            TWD: r.twd || DEFAULT_FX_FROM_HKD.TWD,
            CNY: r.cny || DEFAULT_FX_FROM_HKD.CNY,
            KRW: r.krw || DEFAULT_FX_FROM_HKD.KRW,
            USD: r.usd || DEFAULT_FX_FROM_HKD.USD,
            EUR: r.eur || DEFAULT_FX_FROM_HKD.EUR,
            GBP: r.gbp || DEFAULT_FX_FROM_HKD.GBP,
          },
          fetchedAt: Date.now(),
          date: data2.date || new Date().toISOString().slice(0, 10),
          source: 'Currency-API (CDN)',
        };
        localStorage.setItem(FX_CACHE_KEY, JSON.stringify(payload));
        return { ...payload, live: true };
      }
    }
  } catch {
    // Offline fallback
  }

  if (cached) {
    return { ...cached, live: false };
  }
  return {
    rates: { ...DEFAULT_FX_FROM_HKD },
    fetchedAt: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    source: 'Offline Fallback',
    live: false,
  };
}
