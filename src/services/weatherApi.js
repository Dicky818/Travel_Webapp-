const WEATHER_CACHE_KEY = 'jp_travel_weather_cache_v1';
const TTL_MS = 1000 * 60 * 60 * 3;

export async function fetchJapanWeather(lat = 35.6762, lng = 139.6503, cityId = 'tokyo') {
  const key = `${WEATHER_CACHE_KEY}_${cityId}`;
  try {
    const cachedRaw = localStorage.getItem(key);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (Date.now() - cached.fetchedAt < TTL_MS) {
        return cached;
      }
    }
  } catch {
    // ignore
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode&timezone=Asia%2FTokyo&forecast_days=7`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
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
        };
        localStorage.setItem(key, JSON.stringify(payload));
        return payload;
      }
    }
  } catch {
    // fallback
  }

  return {
    cityId,
    minTemp: 9,
    maxTemp: 17,
    rainProb: 25,
    days: [],
    fetchedAt: Date.now(),
    live: false,
  };
}
