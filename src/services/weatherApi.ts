import { createTimeoutController } from '../utils/http';

export interface WeatherForecastDay {
  date: string;
  minC: number;
  maxC: number;
  rainProb: number;
}

export type WeatherCacheStatus = 'live' | 'cache' | 'offline';

export interface WeatherData {
  cityId: string;
  minTemp: number;
  maxTemp: number;
  rainProb: number;
  days: WeatherForecastDay[];
  fetchedAt: number;
  live: boolean;
  source: string;
  sourceUrl: string;
  cacheStatus: WeatherCacheStatus;
}

interface OpenMeteoDailyForecast {
  time?: string[];
  temperature_2m_min?: number[];
  temperature_2m_max?: number[];
  precipitation_probability_max?: Array<number | null | undefined>;
}

interface OpenMeteoDailyResponse {
  daily?: OpenMeteoDailyForecast;
}

const WEATHER_CACHE_KEY = 'jp_travel_weather_cache_v1';
const TTL_MS = 1000 * 60 * 60 * 3;
const WEATHER_SOURCE_NAME = 'Open-Meteo';
const WEATHER_SOURCE_URL = 'https://open-meteo.com/';

export async function fetchJapanWeather(
  lat = 35.6762,
  lng = 139.6503,
  cityId = 'tokyo',
): Promise<WeatherData> {
  const key = `${WEATHER_CACHE_KEY}_${cityId}`;
  let staleCached: WeatherData | null = null;
  try {
    const cachedRaw = localStorage.getItem(key);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw) as WeatherData;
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
      const data = (await res.json()) as OpenMeteoDailyResponse;
      const d = data?.daily;
      if (d && Array.isArray(d.temperature_2m_min) && d.temperature_2m_min.length) {
        const minTemp = Math.round(Math.min(...d.temperature_2m_min));
        const maxTemp = Math.round(Math.max(...(d.temperature_2m_max || d.temperature_2m_min)));
        const precipArr = d.precipitation_probability_max || [20];
        const avgRain = Math.round(
          precipArr.reduce<number>((a, b) => a + (b || 0), 0) /
            Math.max(1, (d.precipitation_probability_max || []).length),
        );
        const days: WeatherForecastDay[] = (d.time || []).map((date, idx) => ({
          date,
          minC: Math.round(d.temperature_2m_min![idx]),
          maxC: Math.round((d.temperature_2m_max || d.temperature_2m_min!)[idx]),
          rainProb: d.precipitation_probability_max?.[idx] ?? 0,
        }));
        const payload: WeatherData = {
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
