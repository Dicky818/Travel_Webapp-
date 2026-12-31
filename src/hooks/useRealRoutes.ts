import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildLegCacheKey,
  fetchDayRealRoutes,
  fetchRealLegRoute,
  isRoutableMode,
} from '../services/routingApi';
import type { CachedRouteEntry, LangCode, Stop, Trip } from '../types/travel';
import { getAllCachedRoutes } from '../utils/db';
import { haversineKm } from '../utils/geo';
import { t } from '../utils/i18n';

export interface UseRealRoutesReturn {
  realRoutesByLegKey: Record<string, CachedRouteEntry>;
  routingDayIdx: number | null;
  visibleMapDayIndices: number[] | null;
  setVisibleMapDayIndices: (indices: number[] | null) => void;
  handleFetchDayRealRoutes: (dayIndex: number) => Promise<void>;
}

export function useRealRoutes(
  activeTrip: Trip | undefined,
  activeDayIndex: number,
  lang: LangCode,
  notify: (msg: string) => void,
): UseRealRoutesReturn {
  const [realRoutesByLegKey, setRealRoutesByLegKey] = useState<Record<string, CachedRouteEntry>>(
    {},
  );
  const [routingDayIdx, setRoutingDayIdx] = useState<number | null>(null);
  const [visibleMapDayIndices, setVisibleMapDayIndices] = useState<number[] | null>(null);

  const realRoutesRef = useRef<Record<string, CachedRouteEntry>>({});
  const inFlightLegKeysRef = useRef<Set<string>>(new Set());
  realRoutesRef.current = realRoutesByLegKey;

  useEffect(() => {
    let active = true;
    void getAllCachedRoutes().then((routesMap) => {
      if (active && routesMap && Object.keys(routesMap).length > 0) {
        setRealRoutesByLegKey((prev) => ({ ...routesMap, ...prev }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-resolve real road/rail routes for currently visible days (OSRM + local OSM rail tracks)
  useEffect(() => {
    const days = activeTrip?.days || [];
    if (!days.length) return undefined;

    const targetIndices = Array.isArray(visibleMapDayIndices)
      ? visibleMapDayIndices
      : activeDayIndex >= 0
        ? [activeDayIndex]
        : days.map((_, idx) => idx);

    const pendingLegs: Array<{ key: string; mode: string; a: Stop; b: Stop }> = [];
    for (const dIdx of targetIndices) {
      const stops = days[dIdx]?.stops || [];
      for (let i = 1; i < stops.length; i += 1) {
        const a = stops[i - 1];
        const b = stops[i];
        const mode = b?.modeFromPrev || 'rail';
        if (!isRoutableMode(mode)) continue;
        const aLat = Number(a?.lat);
        const aLng = Number(a?.lng);
        const bLat = Number(b?.lat);
        const bLng = Number(b?.lng);
        if (
          !Number.isFinite(aLat) ||
          !Number.isFinite(aLng) ||
          !Number.isFinite(bLat) ||
          !Number.isFinite(bLng)
        ) {
          continue;
        }
        const straightKm = haversineKm([aLat, aLng], [bLat, bLng]);
        if (straightKm < 0.05 || straightKm > 900) continue;
        const key = buildLegCacheKey(mode, a, b);
        if (!key || realRoutesRef.current[key] || inFlightLegKeysRef.current.has(key)) continue;
        pendingLegs.push({ key, mode, a, b });
      }
    }

    if (pendingLegs.length === 0) return undefined;

    const ctrl = new AbortController();
    let cancelled = false;
    pendingLegs.forEach((leg) => inFlightLegKeysRef.current.add(leg.key));

    void (async () => {
      let networkCalls = 0;
      for (const leg of pendingLegs) {
        if (cancelled || ctrl.signal.aborted) break;
        try {
          if (networkCalls > 0) {
            await new Promise((resolve) => setTimeout(resolve, 220));
            if (cancelled || ctrl.signal.aborted) break;
          }
          const res = await fetchRealLegRoute(leg.mode, leg.a, leg.b, ctrl.signal);
          if (res?.fromNetwork) networkCalls += 1;
          if (!cancelled && res?.record) {
            const rec = res.record as unknown as CachedRouteEntry;
            setRealRoutesByLegKey((prev) => ({ ...prev, [leg.key]: rec }));
          }
        } catch {
          // Non-fatal; fallback straight/dashed line remains visible
        } finally {
          inFlightLegKeysRef.current.delete(leg.key);
        }
      }
    })();

    return () => {
      cancelled = true;
      ctrl.abort();
      pendingLegs.forEach((leg) => inFlightLegKeysRef.current.delete(leg.key));
    };
  }, [activeTrip, visibleMapDayIndices, activeDayIndex]);

  const handleFetchDayRealRoutes = useCallback(
    async (dayIndex: number) => {
      const targetDay = activeTrip?.days?.[dayIndex];
      if (!targetDay || (targetDay.stops || []).length < 2) return;
      setRoutingDayIdx(dayIndex);
      try {
        const { totalLegCount, fetchedCount, fallbackCount } = await fetchDayRealRoutes(
          targetDay.stops || [],
          null,
          {
            existingRoutesMap: realRoutesRef.current as Record<string, never>,
            forceRefresh: true,
            onLegResolved: (key, rec) => {
              setRealRoutesByLegKey((prev) => ({
                ...prev,
                [key]: rec as unknown as CachedRouteEntry,
              }));
            },
          },
        );
        if (totalLegCount === 0) {
          notify(t(lang, 'routing.noRoadLegs'));
        } else if (fetchedCount > 0) {
          notify(t(lang, 'routing.success', { n: fetchedCount }));
        } else if (fallbackCount > 0) {
          notify(t(lang, 'routing.fallbackToast'));
        }
      } finally {
        setRoutingDayIdx(null);
      }
    },
    [activeTrip, lang, notify],
  );

  return {
    realRoutesByLegKey,
    routingDayIdx,
    visibleMapDayIndices,
    setVisibleMapDayIndices,
    handleFetchDayRealRoutes,
  };
}
