import { describe, expect, it } from 'vitest';
import {
  MEMORIES_ARCHIVE_FORMAT,
  createMemoriesZipBytes,
  extractMemoriesZipBytes,
  mergeMemoriesPayload,
} from '../utils/memoriesArchive';
import {
  buildTravelCalendarModel,
  buildTripReplayWaypoints,
  computePassportStats,
  createStampRecord,
  suggestStampPreset,
  verifyGpsProximity,
} from '../utils/passportEngine';
import { buildShareCardModel } from '../utils/shareCardGenerator';

describe('passport engine, travel calendar & replay waypoints', () => {
  it('suggests themed presets and validates 500m GPS proximity threshold', () => {
    const shrine = suggestStampPreset({ name: '伏見稻荷大社' });
    expect(shrine.iconId).toBe('shrine');
    expect(shrine.shape).toBe('circle');

    const close = verifyGpsProximity(35.7148, 139.7967, 35.7155, 139.797);
    expect(close.verified).toBe(true);
    expect(close.distanceM).toBeLessThan(500);

    const far = verifyGpsProximity(35.7148, 139.7967, 35.6586, 139.7454);
    expect(far.verified).toBe(false);
    expect(far.distanceM).toBeGreaterThan(500);
  });

  it('respects homeCountry exclusion toggle in passport stats and builds cross-year calendar', () => {
    const stamp = createStampRecord({
      title: 'Senso-ji',
      country: 'JP',
      city: 'Tokyo',
      date: '2026-12-30',
      lat: 35.7148,
      lng: 139.7967,
    });
    const trips = [
      {
        id: 't_cross',
        title: 'Tokyo NYE',
        country: 'JP',
        startDate: '2026-12-30',
        days: [
          { id: 'd1', stops: [{ id: 's1', name: 'Senso-ji', lat: 35.7148, lng: 139.7967 }] },
          { id: 'd2', stops: [] },
          { id: 'd3', stops: [] },
          { id: 'd4', stops: [] },
        ],
        stamps: [stamp],
        flights: [],
      },
    ];

    const excluded = computePassportStats(trips, {
      homeCountry: 'HK',
      includeHomeInStats: false,
      visitedCountriesManual: ['HK', 'FR'],
    });
    expect(excluded.visitedCountries).toContain('JP');
    expect(excluded.visitedCountries).toContain('FR');
    expect(excluded.visitedCountries).not.toContain('HK');

    const included = computePassportStats(trips, {
      homeCountry: 'HK',
      includeHomeInStats: true,
      visitedCountriesManual: ['HK', 'FR'],
    });
    expect(included.visitedCountries).toContain('HK');

    const cal2026 = buildTravelCalendarModel(trips, { homeCountry: 'HK' }, 2026);
    const cal2027 = buildTravelCalendarModel(trips, { homeCountry: 'HK' }, 2027);
    expect(cal2026.stats.totalDays).toBe(2); // Dec 30, Dec 31
    expect(cal2027.stats.totalDays).toBe(2); // Jan 1, Jan 2

    const waypoints = buildTripReplayWaypoints(trips[0]);
    expect(waypoints.length).toBe(1);
    expect(waypoints[0].stamp?.title).toBe('Senso-ji');
  });

  it('hides expense figures by default in share card model unless explicitly enabled', () => {
    const trip = {
      id: 't1',
      title: 'Kyoto Autumn',
      country: 'JP',
      startDate: '2026-11-10',
      days: [{ id: 'd1', stops: [{ id: 's1', name: 'Kiyomizu', lat: 34.9949, lng: 135.785 }] }],
      stamps: [],
      flights: [],
    };
    const hidden = buildShareCardModel({
      mode: 'trip',
      trip,
      expenseHkd: 12500,
      showExpenses: false,
      lang: 'zh-HK',
    });
    expect(hidden.kpis[3].value).toContain('km');
    expect(hidden.kpis.some((k) => k.value.includes('12,500'))).toBe(false);

    const shown = buildShareCardModel({
      mode: 'trip',
      trip,
      expenseHkd: 12500,
      showExpenses: true,
      lang: 'zh-HK',
    });
    expect(shown.kpis[3].value).toContain('12,500');
  });

  it('round-trips .gtp-memories.zip archive and deduplicates merged stamps', async () => {
    const stampA = createStampRecord({
      title: 'Fushimi Inari',
      country: 'JP',
      date: '2026-11-11',
      lat: 34.9671,
      lng: 135.7727,
    });
    const stampB = createStampRecord({
      title: 'Kinkaku-ji',
      country: 'JP',
      date: '2026-11-12',
      lat: 35.0394,
      lng: 135.7292,
    });
    const bytes = await createMemoriesZipBytes(
      {
        format: MEMORIES_ARCHIVE_FORMAT,
        exportedAt: '2026-11-12T10:00:00.000Z',
        tripTitle: 'Kyoto',
        country: 'JP',
        stamps: [stampA, stampB],
        photoFootprints: [],
      },
      {},
    );
    const parsed = await extractMemoriesZipBytes(bytes);
    expect(parsed.manifest.format).toBe(MEMORIES_ARCHIVE_FORMAT);
    expect((parsed.manifest.stamps || []).length).toBe(2);

    const merged = mergeMemoriesPayload(
      { stamps: [stampA], photoFootprints: [] },
      parsed.manifest,
    );
    expect(merged.addedStampsCount).toBe(1);
    expect(merged.nextStamps.length).toBe(2);
  });
});
