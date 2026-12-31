import { useCallback, useEffect, useMemo, useState } from 'react';
import { matchCityCoords } from '../data/japanCities';
import { fetchLiveFxFromHkd, readCachedFx } from '../services/fxApi';
import { fetchJapanWeather, type WeatherData } from '../services/weatherApi';
import type { FxState, Trip } from '../types/travel';
import { getEffectiveRates } from '../utils/currency';

export interface UseLiveFxWeatherReturn {
  fxState: FxState;
  weather: WeatherData | null;
  effectiveRates: Record<string, number>;
  refreshFx: () => Promise<void>;
}

export function useLiveFxWeather(
  activeTrip: Trip | undefined,
  customJpyPerHkd: string,
): UseLiveFxWeatherReturn {
  const [fxState, setFxState] = useState<FxState>(() => {
    const cached = readCachedFx();
    return cached
      ? {
          rates: cached.rates,
          live: Boolean(cached.live),
          source: cached.source || 'Cache',
          date: cached.date || '',
        }
      : { rates: null, live: false, source: 'Offline', date: '' };
  });
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    let active = true;
    void fetchLiveFxFromHkd(false).then((next) => {
      if (active) setFxState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeTrip) return undefined;
    let active = true;
    const city = matchCityCoords(activeTrip.region, activeTrip.days);
    void fetchJapanWeather(city.lat, city.lng, city.id).then((next) => {
      if (active) setWeather(next);
    });
    return () => {
      active = false;
    };
  }, [activeTrip?.id, activeTrip?.region]);

  const effectiveRates = useMemo(
    () => getEffectiveRates(fxState?.rates, customJpyPerHkd),
    [fxState, customJpyPerHkd],
  );

  const refreshFx = useCallback(async () => {
    const next = await fetchLiveFxFromHkd(true);
    setFxState(next);
  }, []);

  return { fxState, weather, effectiveRates, refreshFx };
}
