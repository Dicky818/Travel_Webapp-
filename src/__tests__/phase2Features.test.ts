import { describe, expect, it } from 'vitest';
import {
  MAX_UNDO_STEPS,
  popRedoEntry,
  popUndoEntry,
  pushUndoEntry,
  type UndoStackState,
} from '../hooks/useUndoRedo';
import type { Trip } from '../types/travel';
import {
  parseCurrencyExpression,
  searchCommandPaletteItems,
} from '../utils/commandPaletteEngine';
import { DEFAULT_FX_FROM_HKD } from '../utils/currency';
import { BASEMAP_OPTIONS, getMapStyle } from '../utils/mapStyleBuilder';
import { countTripRoutableLegs } from '../utils/offlineReadiness';
import { extractCoordsFromTextOrUrl, parseShareTargetPayload } from '../utils/shareTargetParser';
import { getNextThemeMode, normalizeThemeMode, resolveTheme } from '../utils/theme';
import { buildUrlWithQueryState, parseUrlQueryState } from '../utils/urlState';

function makeTrip(title: string, stopNames: string[] = ['Tokyo Tower']): Trip {
  return {
    id: 'trip_test_1',
    title,
    country: 'JP',
    region: 'Tokyo',
    startDate: '2026-12-20',
    members: ['Alex'],
    days: [
      {
        id: 'day_1',
        title: 'Day 1',
        stops: stopNames.map((name, idx) => ({
          id: `st_${idx}`,
          name,
          lat: 35.6586 + idx * 0.01,
          lng: 139.7454 + idx * 0.01,
          modeFromPrev: 'walk',
        })),
      },
    ],
  };
}

describe('Phase 2: Theme & Carto Dark Matter Basemap', () => {
  it('normalizes and cycles theme modes cleanly', () => {
    expect(normalizeThemeMode('dark')).toBe('dark');
    expect(normalizeThemeMode('light')).toBe('light');
    expect(normalizeThemeMode('invalid')).toBe('system');
    expect(getNextThemeMode('system')).toBe('light');
    expect(getNextThemeMode('light')).toBe('dark');
    expect(getNextThemeMode('dark')).toBe('system');
    expect(resolveTheme('dark')).toBe('dark');
    expect(resolveTheme('light')).toBe('light');
  });

  it('registers OpenFreeMap Dark zero-API-key vector basemap style', () => {
    expect(BASEMAP_OPTIONS.some((o) => o.id === 'carto-dark')).toBe(true);
    const style = getMapStyle('carto-dark');
    expect(style).toBe('https://tiles.openfreemap.org/styles/dark');
  });
});

describe('Phase 2: 30-Step Undo / Redo Stack', () => {
  it('supports undo, redo, branch clearing, and 30-step cap', () => {
    let stack: UndoStackState = { past: [], future: [] };
    for (let i = 0; i < MAX_UNDO_STEPS + 5; i += 1) {
      stack = pushUndoEntry(stack, makeTrip(`Step ${i}`), `edit-${i}`);
    }
    expect(stack.past.length).toBe(MAX_UNDO_STEPS);
    expect(stack.past[0].trip.title).toBe('Step 5');

    const current = makeTrip('Latest');
    const undone = popUndoEntry(stack, current);
    expect(undone).not.toBeNull();
    expect(undone!.restored.trip.title).toBe('Step 34');
    expect(undone!.stack.future.length).toBe(1);

    const redone = popRedoEntry(undone!.stack, undone!.restored.trip);
    expect(redone).not.toBeNull();
    expect(redone!.restored.trip.title).toBe('Latest');
    expect(redone!.stack.future.length).toBe(0);

    // New mutation after undo clears redo branch
    const branched = pushUndoEntry(undone!.stack, makeTrip('Branch'), 'new');
    expect(branched.future.length).toBe(0);
  });
});

describe('Phase 2: Query String Deep-Link Routing', () => {
  it('parses deep-link parameters and strictly preserves #share= hash', () => {
    const parsed = parseUrlQueryState('?trip=trip_kyoto&tab=guide&day=2&country=jp&airport=nrt');
    expect(parsed.tripId).toBe('trip_kyoto');
    expect(parsed.tab).toBe('guide');
    expect(parsed.dayIndex).toBe(1);
    expect(parsed.country).toBe('JP');
    expect(parsed.airport).toBe('NRT');

    const nextUrl = buildUrlWithQueryState(
      'https://dicky818.github.io/Travel_Webapp-/?tab=itinerary#share=v1_ENCODED_PAYLOAD',
      { tripId: 'trip_tokyo', tab: 'expenses', dayIndex: 0 },
    );
    expect(nextUrl).toContain('trip=trip_tokyo');
    expect(nextUrl).toContain('tab=expenses');
    expect(nextUrl).toContain('day=1');
    expect(nextUrl).toContain('#share=v1_ENCODED_PAYLOAD');
  });

  it('omits default tab=itinerary and day=all for clean URLs', () => {
    const clean = buildUrlWithQueryState('https://example.com/?tab=expenses&day=3', {
      tripId: 't1',
      tab: 'itinerary',
      dayIndex: -1,
    });
    expect(clean).toBe('/?trip=t1');
  });
});

describe('Phase 2: Command Palette Currency Calculator & Search', () => {
  it('parses currency codes, symbols, and explicit target conversions', () => {
    const jpy = parseCurrencyExpression('5000 JPY', DEFAULT_FX_FROM_HKD, 'HKD');
    expect(jpy).not.toBeNull();
    expect(jpy!.from).toBe('JPY');
    expect(jpy!.amount).toBe(5000);
    expect(jpy!.targets[0].code).toBe('HKD');
    expect(jpy!.targets[0].value).toBeGreaterThan(200);

    const eurToJpy = parseCurrencyExpression('120 EUR to JPY', DEFAULT_FX_FROM_HKD, 'HKD');
    expect(eurToJpy).not.toBeNull();
    expect(eurToJpy!.from).toBe('EUR');
    expect(eurToJpy!.targets[0].code).toBe('JPY');

    const sym = parseCurrencyExpression('¥3,500', DEFAULT_FX_FROM_HKD, 'HKD');
    expect(sym).not.toBeNull();
    expect(sym!.from).toBe('JPY');
    expect(sym!.amount).toBe(3500);

    expect(parseCurrencyExpression('Tokyo Tower', DEFAULT_FX_FROM_HKD, 'HKD')).toBeNull();
  });

  it('searches stops, airports, and countries by code and name', () => {
    const trip = makeTrip('Tokyo Autumn', ['Senso-ji Temple', 'Shibuya Sky']);
    const results = searchCommandPaletteItems({
      query: 'NRT',
      lang: 'en',
      activeTrip: trip,
      trips: [trip],
      navAndActionItems: [],
      airports: [
        {
          iata: 'NRT',
          icao: 'RJAA',
          name: 'Narita International Airport',
          city: 'Tokyo',
          country: 'JP',
          lat: 35.7647,
          lng: 140.3864,
          elevFt: 141,
          size: 'L',
          rwyCount: 2,
          maxRwyM: 4000,
          homeUrl: '',
          wikiUrl: '',
          alias: '成田',
          searchBlob: 'nrt rjaa narita tokyo jp 成田',
        },
      ],
      countries: [],
    });
    expect(results[0]?.kind).toBe('airport');
    expect(results[0]?.airportCode).toBe('NRT');

    const stopHits = searchCommandPaletteItems({
      query: 'Shibuya',
      lang: 'en',
      activeTrip: trip,
      trips: [trip],
      navAndActionItems: [],
    });
    expect(stopHits[0]?.kind).toBe('stop');
    expect(stopHits[0]?.title).toBe('Shibuya Sky');
  });
});

describe('Phase 2: Android Share Target Parser & Offline Leg Counter', () => {
  it('extracts place name and coordinates from Google Maps URLs', () => {
    const parsed = parseShareTargetPayload({
      shareTitle: 'Senso-ji - Google Maps',
      shareUrl: 'https://www.google.com/maps/place/Senso-ji/@35.7147651,139.7966553,17z/data=!3d35.714765!4d139.796655',
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe('Senso-ji');
    expect(parsed!.lat).toBeCloseTo(35.714765, 4);
    expect(parsed!.lng).toBeCloseTo(139.796655, 4);

    const appleCoords = extractCoordsFromTextOrUrl('https://maps.apple.com/?ll=34.985849,135.758767&q=Kyoto');
    expect(appleCoords?.lat).toBeCloseTo(34.9858, 3);
    expect(appleCoords?.lng).toBeCloseTo(135.7588, 3);
  });

  it('counts routable trip legs accurately for offline readiness', () => {
    const trip = makeTrip('Route Test', ['Spot A', 'Spot B', 'Spot C']);
    const counts = countTripRoutableLegs(trip, new Set());
    expect(counts.total).toBe(2);
    expect(counts.cached).toBe(0);
  });
});
