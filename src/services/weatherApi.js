import { createTimeoutController } from '../utils/http.js';

const WEATHER_CACHE_KEY = 'jp_travel_weather_cache_v1';
const TTL_MS = 1000 * 60 * 60 * 3;
const WEATHER_SOURCE_NAME = 'Open-Meteo';
const WEATHER_SOURCE_URL = 'https://open-meteo.com/';

export async function fetchJapanWeather(lat = 35.6762, lng = 139.6503, cityId = 'tokyo') {
  const key = `${WEATHER_CACHE_KEY}_${cityId}`;
  let staleCached = null;
  try {
    const cachedRaw = localStorage.getItem(key);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      staleCached = cached;
      if (Date.now() - cached.fetchedAt < TTL_MS) {
        return {
          ...cached,
          source: cached.source || WEATHER_SOURCE_NAME,
          sourceUrl: cached.sourceUrl || WEATHER_SOURCE_URL,
          cacheStatus: 'cache',
        };
      }
    }
  } catch {
    // ignore
  }

  const { signal, cleanup } = createTimeoutController(null, 7000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode&timezone=Asia%2FTokyo&forecast_days=7`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      const d = data?.daily;
      if (d && Array.isArray(d.temperature_2m_min) && d.temperature_2m_min.length) {
        const minTemp = Math.round(Math.min(...d.temperature_2m_min));
        const maxTemp = Math.round(Math.max(...d.temperature_2m_max));
        const avgRain = Math.round(
          (d.precipitation_probability_max || [20]).reduce((a, b) => a + (b || 0), 0) /
            Math.max(1, (d.precipitation_probability_max || []).length),
        );
        const days = (d.time || []).map((date, idx) => ({
          date,
          minC: Math.round(d.temperature_2m_min[idx]),
          maxC: Math.round(d.temperature_2m_max[idx]),
          rainProb: d.precipitation_probability_max?.[idx] ?? 0,
        }));
        const payload = {
          cityId,
          minTemp,
          maxTemp,
          rainProb: avgRain,
          days,
          fetchedAt: Date.now(),
          live: true,
          source: WEATHER_SOURCE_NAME,
          sourceUrl: WEATHER_SOURCE_URL,
          cacheStatus: 'live',
        };
        try {
          localStorage.setItem(key, JSON.stringify(payload));
        } catch {
          // ignore quota errors
        }
        return payload;
      }
    }
  } catch {
    // fallback below
  } finally {
    cleanup();
  }

  if (staleCached && Number.isFinite(staleCached.minTemp)) {
    return {
      ...staleCached,
      source: staleCached.source || WEATHER_SOURCE_NAME,
      sourceUrl: staleCached.sourceUrl || WEATHER_SOURCE_URL,
      cacheStatus: 'cache',
      live: false,
    };
  }

  return {
    cityId,
    minTemp: 9,
    maxTemp: 17,
    rainProb: 25,
    days: [],
    fetchedAt: Date.now(),
    live: false,
    source: WEATHER_SOURCE_NAME,
    sourceUrl: WEATHER_SOURCE_URL,
    cacheStatus: 'offline',
  };
}
