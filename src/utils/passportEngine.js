import { haversineKm } from './geo.js';

export const WORLD_COUNTRY_TOTAL = 195;

export const STAMP_SHAPES = ['circle', 'oval', 'rect', 'shield'];

export const STAMP_INK_PALETTE = [
  { id: 'crimson', hex: '#b91c1c' },
  { id: 'navy', hex: '#1d4ed8' },
  { id: 'emerald', hex: '#047857' },
  { id: 'plum', hex: '#7e22ce' },
  { id: 'ochre', hex: '#b45309' },
  { id: 'charcoal', hex: '#1e293b' },
];

export const STAMP_ICON_IDS = [
  'landmark',
  'shrine',
  'temple',
  'castle',
  'tower',
  'mountain',
  'beach',
  'island',
  'park',
  'city',
  'bridge',
  'museum',
  'art',
  'food',
  'ramen',
  'sushi',
  'coffee',
  'market',
  'wine',
  'shopping',
  'hotel',
  'train',
  'shinkansen',
  'plane',
  'airport',
  'ship',
  'car',
  'stadium',
  'camera',
  'ticket',
  'star',
  'compass',
];

let worldCountriesCache = null;

export async function loadWorldCountriesGeoJson() {
  if (worldCountriesCache) return worldCountriesCache;
  const mod = await import('../data/global/global-world-countries.json');
  worldCountriesCache = mod.default || mod;
  return worldCountriesCache;
}

export function deterministicTiltDeg(seedStr = '') {
  const s = String(seedStr || 'stamp');
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) % 997;
  }
  const offset = (hash % 15) - 7; // -7° to +7°
  return offset === 0 ? -3 : offset;
}

/**
 * Smart default stamp preset (icon + shape + ink color) based on category & keywords.
 * Users can always override every property in StampEditorModal.
 */
export function suggestStampPreset(place = {}) {
  const name = String(place.title || place.name || '').toLowerCase();
  const cat = String(place.category || '').toLowerCase();

  if (/神社|神宮|鳥居|稻荷|稲荷|shrine|torii|inari/.test(name)) {
    return { iconId: 'shrine', shape: 'circle', inkColor: '#b91c1c' };
  }
  if (/寺|廟|temple|wat |pagoda|senso|kiyomizu|大仏/.test(name)) {
    return { iconId: 'temple', shape: 'circle', inkColor: '#b91c1c' };
  }
  if (/城|castle|palace|宮殿|皇居|景福宮/.test(name)) {
    return { iconId: 'castle', shape: 'shield', inkColor: '#1d4ed8' };
  }
  if (/塔|tower|skytree|晴空塔|展望|observatory|101/.test(name)) {
    return { iconId: 'tower', shape: 'oval', inkColor: '#1d4ed8' };
  }
  if (/機場|空港|airport|terminal/.test(name)) {
    return { iconId: 'airport', shape: 'rect', inkColor: '#1d4ed8' };
  }
  if (/新幹線|shinkansen/.test(name)) {
    return { iconId: 'shinkansen', shape: 'rect', inkColor: '#047857' };
  }
  if (/駅|站|station|metro|rail/.test(name) || cat === 'transport') {
    return { iconId: 'train', shape: 'rect', inkColor: '#1d4ed8' };
  }
  if (/拉麵|拉面|ramen|麵|うどん|そば/.test(name)) {
    return { iconId: 'ramen', shape: 'circle', inkColor: '#b45309' };
  }
  if (/壽司|寿司|sushi|海鮮|刺身|築地|豐洲/.test(name)) {
    return { iconId: 'sushi', shape: 'circle', inkColor: '#b91c1c' };
  }
  if (/咖啡|cafe|coffee|茶|matcha|抹茶/.test(name)) {
    return { iconId: 'coffee', shape: 'oval', inkColor: '#b45309' };
  }
  if (/市場|夜市|market|商店街|黑門|錦市場/.test(name)) {
    return { iconId: 'market', shape: 'rect', inkColor: '#047857' };
  }
  if (/酒|bar|izakaya|居酒屋|燒肉|焼肉/.test(name) || cat === 'food') {
    return { iconId: 'food', shape: 'circle', inkColor: '#b45309' };
  }
  if (/海灘|沙灘|beach|海|bay|海岸/.test(name)) {
    return { iconId: 'beach', shape: 'oval', inkColor: '#1d4ed8' };
  }
  if (/島|岛|island|江之島|宮島/.test(name)) {
    return { iconId: 'island', shape: 'oval', inkColor: '#047857' };
  }
  if (/山|富士|mount|fuji|peak|alps/.test(name)) {
    return { iconId: 'mountain', shape: 'shield', inkColor: '#047857' };
  }
  if (/公園|park|花園|garden|嵐山|竹林/.test(name)) {
    return { iconId: 'park', shape: 'circle', inkColor: '#047857' };
  }
  if (/美術館|博物館|museum|gallery|louvre/.test(name)) {
    return { iconId: 'museum', shape: 'rect', inkColor: '#7e22ce' };
  }
  if (/球場|體育館|stadium|arena|dome/.test(name)) {
    return { iconId: 'stadium', shape: 'shield', inkColor: '#047857' };
  }
  if (/百貨|商場|購物|outlet|mall|ginza|shibuya|shopping/.test(name) || cat === 'shopping') {
    return { iconId: 'shopping', shape: 'rect', inkColor: '#7e22ce' };
  }
  if (/酒店|飯店|旅館|溫泉|hotel|ryokan|onsen/.test(name) || cat === 'hotel') {
    return { iconId: 'hotel', shape: 'oval', inkColor: '#7e22ce' };
  }
  if (/橋|bridge/.test(name)) {
    return { iconId: 'bridge', shape: 'oval', inkColor: '#1d4ed8' };
  }
  return { iconId: 'landmark', shape: 'circle', inkColor: '#1d4ed8' };
}

/**
 * Verifies live GPS proximity against target place coordinates.
 */
export function verifyGpsProximity(userLat, userLng, targetLat, targetLng, thresholdM = 500) {
  const nums = [userLat, userLng, targetLat, targetLng].map(Number);
  if (!nums.every(Number.isFinite)) {
    return { verified: false, distanceM: null };
  }
  const distKm = haversineKm([nums[0], nums[1]], [nums[2], nums[3]]);
  const distanceM = Math.round(distKm * 1000);
  return {
    verified: distanceM <= Math.max(50, Number(thresholdM) || 500),
    distanceM,
  };
}

function addDaysYmd(baseYmd, offsetDays = 0) {
  if (!baseYmd) return new Date().toISOString().slice(0, 10);
  const clean = String(baseYmd).slice(0, 10);
  const d = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + Number(offsetDays || 0));
  return d.toISOString().slice(0, 10);
}

/**
 * Creates a normalized, backward-compatible passport stamp object.
 */
export function createStampRecord(input = {}) {
  const id = input.id || `stamp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const preset = suggestStampPreset(input);
  const title = String(input.title || input.name || '').trim() || 'Untitled Place';
  const country = String(input.country || 'JP').trim().toUpperCase().slice(0, 2);
  const lat = Number(input.lat);
  const lng = Number(input.lng);

  return {
    id,
    title,
    country: /^[A-Z]{2}$/.test(country) ? country : 'JP',
    city: String(input.city || '').trim(),
    date: String(input.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    lat: Number.isFinite(lat) ? Number(lat.toFixed(6)) : null,
    lng: Number.isFinite(lng) ? Number(lng.toFixed(6)) : null,
    shape: STAMP_SHAPES.includes(input.shape) ? input.shape : preset.shape,
    inkColor: /^#[0-9a-f]{6}$/i.test(String(input.inkColor || ''))
      ? String(input.inkColor)
      : preset.inkColor,
    iconId: STAMP_ICON_IDS.includes(input.iconId) ? input.iconId : preset.iconId,
    tiltDeg: Number.isFinite(Number(input.tiltDeg))
      ? Math.max(-12, Math.min(12, Math.round(Number(input.tiltDeg))))
      : deterministicTiltDeg(`${id}_${title}`),
    gpsVerified: Boolean(input.gpsVerified),
    note: String(input.note || '').trim(),
    photoMediaIds: Array.isArray(input.photoMediaIds)
      ? input.photoMediaIds.filter((x) => typeof x === 'string' && x)
      : [],
    sourceStopId: input.sourceStopId ? String(input.sourceStopId) : '',
  };
}

/**
 * Generates new stamp records from stops in a trip that haven't been stamped yet.
 */
export function generateStampsFromTrip(trip, existingStamps = []) {
  if (!trip) return [];
  const existing = Array.isArray(existingStamps) ? existingStamps : trip.stamps || [];
  const existingStopIds = new Set(existing.map((s) => s.sourceStopId).filter(Boolean));
  const existingTitles = new Set(
    existing.map((s) => `${String(s.title || '').trim().toLowerCase()}|${s.date || ''}`),
  );
  const country = String(trip.country || 'JP').toUpperCase();
  const city = String(trip.region || '').trim();
  const generated = [];

  (trip.days || []).forEach((day, dIdx) => {
    const dayDate = day?.date || addDaysYmd(trip.startDate, dIdx);
    (day?.stops || []).forEach((stop) => {
      if (!stop?.name) return;
      if (stop.id && existingStopIds.has(stop.id)) return;
      const fp = `${String(stop.name).trim().toLowerCase()}|${dayDate}`;
      if (existingTitles.has(fp)) return;
      existingTitles.add(fp);

      generated.push(
        createStampRecord({
          title: stop.name,
          category: stop.category,
          country,
          city,
          date: dayDate,
          lat: stop.lat,
          lng: stop.lng,
          note: stop.highlights || '',
          sourceStopId: stop.id || '',
          gpsVerified: false,
        }),
      );
    });
  });

  return generated;
}

function extractAirportIata(raw) {
  const m = String(raw || '')
    .toUpperCase()
    .match(/\b([A-Z]{3})\b/);
  return m ? m[1] : '';
}

/**
 * Aggregates lifetime Digital Travel Passport metrics across all trips + manual visited countries.
 */
export function computePassportStats(
  trips = [],
  userProfile = {},
  airportStore = null,
  todayIso = new Date().toISOString().slice(0, 10),
) {
  const homeCountry = String(userProfile?.homeCountry || '').trim().toUpperCase();
  const includeHome = Boolean(userProfile?.includeHomeInStats);

  const visitedAllSet = new Set();
  const plannedSet = new Set();
  const countryStampCounts = {};
  const allStamps = [];
  let totalDays = 0;
  let verifiedStamps = 0;
  let totalFlightKm = 0;

  // Manual past visited countries
  for (const iso of userProfile?.visitedCountriesManual || []) {
    const clean = String(iso || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(clean)) visitedAllSet.add(clean);
  }

  for (const tr of trips || []) {
    if (!tr) continue;
    const trCountry = String(tr.country || 'JP').trim().toUpperCase();
    const trStamps = Array.isArray(tr.stamps) ? tr.stamps : [];
    const trDays = Array.isArray(tr.days) ? tr.days.length : 0;
    totalDays += trDays;

    const isStartedOrPast =
      trStamps.length > 0 || (tr.startDate && String(tr.startDate).slice(0, 10) <= todayIso);

    if (/^[A-Z]{2}$/.test(trCountry)) {
      if (isStartedOrPast) {
        visitedAllSet.add(trCountry);
      } else {
        plannedSet.add(trCountry);
      }
    }

    for (const st of trStamps) {
      const stIso = String(st.country || trCountry || 'JP').trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(stIso)) {
        visitedAllSet.add(stIso);
        countryStampCounts[stIso] = (countryStampCounts[stIso] || 0) + 1;
      }
      if (st.gpsVerified) verifiedStamps += 1;
      allStamps.push({
        ...st,
        country: stIso,
        tripId: tr.id,
        tripTitle: tr.title,
      });
    }

    // Sum great-circle flight distances when airportStore is available
    if (airportStore?.byIata) {
      for (const fl of tr.flights || []) {
        const fromIata = extractAirportIata(fl.from);
        const toIata = extractAirportIata(fl.to);
        if (!fromIata || !toIata || fromIata === toIata) continue;
        const fromAp = airportStore.byIata.get(fromIata);
        const toAp = airportStore.byIata.get(toIata);
        if (fromAp && toAp) {
          totalFlightKm += Math.round(haversineKm([fromAp.lat, fromAp.lng], [toAp.lat, toAp.lng]));
        }
      }
    }
  }

  // Remove any country already visited from plannedSet
  for (const iso of visitedAllSet) {
    plannedSet.delete(iso);
  }

  const visitedForStats = Array.from(visitedAllSet).filter((iso) =>
    includeHome || !homeCountry ? true : iso !== homeCountry,
  );
  visitedForStats.sort();

  const plannedList = Array.from(plannedSet)
    .filter((iso) => (includeHome || !homeCountry ? true : iso !== homeCountry))
    .sort();

  allStamps.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const visitedCount = visitedForStats.length;
  const worldCoveragePct = Math.min(
    100,
    Number(((visitedCount / WORLD_COUNTRY_TOTAL) * 100).toFixed(1)),
  );

  return {
    homeCountry,
    includeHomeInStats: includeHome,
    visitedCountries: visitedForStats,
    allVisitedCountries: Array.from(visitedAllSet).sort(),
    plannedCountries: plannedList,
    visitedCount,
    worldCoveragePct,
    totalTrips: (trips || []).length,
    totalDays,
    totalStamps: allStamps.length,
    verifiedStamps,
    totalFlightKm,
    countryStampCounts,
    allStamps,
  };
}

function parseYmdUtc(ymd) {
  if (!ymd) return null;
  const clean = String(ymd).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const d = new Date(`${clean}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Pure cross-year 12-month Travel Calendar aggregator.
 * Respects `userProfile.homeCountry` & `includeHomeInStats`, handles multi-month trips cleanly,
 * and returns available years + selected year's 12 monthly buckets and KPIs.
 */
export function buildTravelCalendarModel(trips = [], userProfile = {}, selectedYear = null) {
  const homeCountry = String(userProfile?.homeCountry || '').trim().toUpperCase();
  const includeHome = Boolean(userProfile?.includeHomeInStats);
  const currentYear = new Date().getUTCFullYear();
  const yearSet = new Set([currentYear]);

  const normalizedTrips = [];
  for (const tr of trips || []) {
    if (!tr) continue;
    const country = String(tr.country || 'JP').trim().toUpperCase();
    const isHomeExcluded = Boolean(homeCountry && !includeHome && country === homeCountry);
    const daysCount = Math.max(1, Array.isArray(tr.days) ? tr.days.length : 1);
    const firstDayDate = tr.days?.[0]?.date || tr.startDate || '';
    const startDt = parseYmdUtc(firstDayDate);
    if (!startDt) continue;

    const endDt = new Date(startDt.getTime());
    endDt.setUTCDate(endDt.getUTCDate() + daysCount - 1);

    for (let y = startDt.getUTCFullYear(); y <= endDt.getUTCFullYear(); y += 1) {
      yearSet.add(y);
    }

    normalizedTrips.push({
      id: tr.id,
      title: tr.title || tr.region || country,
      country,
      region: tr.region || '',
      startDt,
      endDt,
      startYmd: startDt.toISOString().slice(0, 10),
      endYmd: endDt.toISOString().slice(0, 10),
      daysCount,
      stampCount: Array.isArray(tr.stamps) ? tr.stamps.length : 0,
      isHomeExcluded,
    });
  }

  const availableYears = Array.from(yearSet).sort((a, b) => b - a);
  const targetYear =
    Number.isFinite(Number(selectedYear)) && yearSet.has(Number(selectedYear))
      ? Number(selectedYear)
      : availableYears[0];

  const months = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    trips: [],
    travelDays: 0,
  }));

  const yearTripIds = new Set();
  const yearCountries = new Set();
  let yearTotalDays = 0;
  let yearTotalStamps = 0;
  let excludedHomeTripCount = 0;

  for (const tr of normalizedTrips) {
    if (tr.endDt.getUTCFullYear() < targetYear || tr.startDt.getUTCFullYear() > targetYear) {
      continue;
    }
    if (tr.isHomeExcluded) {
      excludedHomeTripCount += 1;
      continue;
    }

    yearTripIds.add(tr.id);
    if (/^[A-Z]{2}$/.test(tr.country)) yearCountries.add(tr.country);
    yearTotalStamps += tr.stampCount;

    for (let m = 0; m < 12; m += 1) {
      const mStart = new Date(Date.UTC(targetYear, m, 1));
      const mEnd = new Date(Date.UTC(targetYear, m + 1, 0));
      const overlapStart = tr.startDt > mStart ? tr.startDt : mStart;
      const overlapEnd = tr.endDt < mEnd ? tr.endDt : mEnd;
      if (overlapStart <= overlapEnd) {
        const overlapDays = Math.round((overlapEnd.getTime() - overlapStart.getTime()) / (24 * 60 * 60 * 1000)) + 1;
        yearTotalDays += overlapDays;
        months[m].travelDays += overlapDays;
        months[m].trips.push({
          id: tr.id,
          title: tr.title,
          country: tr.country,
          region: tr.region,
          startDay: overlapStart.getUTCDate(),
          endDay: overlapEnd.getUTCDate(),
          overlapDays,
          totalDays: tr.daysCount,
          stampCount: tr.stampCount,
        });
      }
    }
  }

  let busiestMonth = null;
  let maxMonthDays = 0;
  for (const m of months) {
    m.trips.sort((a, b) => a.startDay - b.startDay);
    if (m.travelDays > maxMonthDays) {
      maxMonthDays = m.travelDays;
      busiestMonth = { month: m.month, days: m.travelDays };
    }
  }

  return {
    selectedYear: targetYear,
    availableYears,
    months,
    stats: {
      totalTrips: yearTripIds.size,
      totalDays: yearTotalDays,
      visitedCountries: Array.from(yearCountries).sort(),
      countryCount: yearCountries.size,
      totalStamps: yearTotalStamps,
      busiestMonth,
      excludedHomeTripCount,
    },
  };
}

/**
 * Builds ordered geographic waypoints for MapLibre Trip Replay Film.
 * Matches itinerary stops with corresponding passport stamps (or synthesizes a preview stamp).
 */
export function buildTripReplayWaypoints(trip = null) {
  if (!trip) return [];
  const stamps = Array.isArray(trip.stamps) ? trip.stamps : [];
  const stampByStopId = new Map();
  const stampByTitle = new Map();
  for (const st of stamps) {
    if (st.sourceStopId) stampByStopId.set(st.sourceStopId, st);
    const key = String(st.title || '').trim().toLowerCase();
    if (key && !stampByTitle.has(key)) stampByTitle.set(key, st);
  }

  const waypoints = [];
  const country = String(trip.country || 'JP').toUpperCase();
  const city = String(trip.region || '').trim();

  (trip.days || []).forEach((day, dIdx) => {
    const dayDate = day?.date || addDaysYmd(trip.startDate, dIdx);
    (day?.stops || []).forEach((stop, sIdx) => {
      const lat = Number(stop?.lat);
      const lng = Number(stop?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        return;
      }
      const matched =
        (stop.id && stampByStopId.get(stop.id)) ||
        stampByTitle.get(String(stop.name || '').trim().toLowerCase()) ||
        createStampRecord({
          id: `replay_preview_${dIdx}_${sIdx}`,
          title: stop.name || `Stop ${sIdx + 1}`,
          category: stop.category,
          country,
          city,
          date: dayDate,
          lat,
          lng,
          note: stop.highlights || '',
        });

      waypoints.push({
        id: stop.id || `wp_${dIdx}_${sIdx}`,
        dayIdx: dIdx,
        dayNumber: dIdx + 1,
        dayTitle: day.title || '',
        date: dayDate,
        time: stop.time || '',
        name: stop.name || matched.title,
        lat,
        lng,
        highlights: stop.highlights || matched.note || '',
        stamp: matched,
        mediaId: matched.photoMediaIds?.[0] || '',
      });
    });
  });

  // If trip has stamps with coords but no stops, fall back to stamps chronologically
  if (waypoints.length === 0 && stamps.length > 0) {
    const sorted = [...stamps]
      .filter((st) => Number.isFinite(Number(st.lat)) && Number.isFinite(Number(st.lng)))
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    sorted.forEach((st, idx) => {
      waypoints.push({
        id: st.id || `wp_st_${idx}`,
        dayIdx: 0,
        dayNumber: 1,
        dayTitle: trip.title || '',
        date: st.date || trip.startDate || '',
        time: '',
        name: st.title,
        lat: Number(st.lat),
        lng: Number(st.lng),
        highlights: st.note || '',
        stamp: st,
        mediaId: st.photoMediaIds?.[0] || '',
      });
    });
  }

  return waypoints;
}


