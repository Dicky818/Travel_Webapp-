import { describe, expect, it } from 'vitest';
import { generateSmartPackingList } from '../utils/packingEngine';
import {
  buildDefaultState,
  mergeGourmetLists,
  parseImportedBackupJson,
} from '../utils/storage';

describe('storage normalization & gourmet merging', () => {
  it('builds a valid default state with seed trips and normalized userProfile', () => {
    const state = buildDefaultState();
    expect(state.version).toBe(1);
    expect(state.lang).toBe('zh-HK');
    expect(state.baseCurrency).toBe('HKD');
    expect(state.trips.length).toBeGreaterThan(0);
    expect(state.activeTripId).toBe(state.trips[0].id);
    expect(Array.isArray(state.userProfile.homePassports)).toBe(true);
    expect(Array.isArray(state.userProfile.visitedCountriesManual)).toBe(true);
  });

  it('deduplicates gourmet items by id and coordinate fingerprint', () => {
    const primary = [
      { id: 'g1', name: 'Ichiran', jpName: '一蘭', lat: 35.6895, lng: 139.6917 },
    ];
    const secondary = [
      { id: 'g1', name: 'Ichiran Duplicate ID', lat: 35.0, lng: 135.0 },
      { id: 'g2', name: '一蘭', jpName: '一蘭', lat: 35.68951, lng: 139.69171 },
      { id: 'g3', name: 'Kagari', jpName: '篝', lat: 35.6716, lng: 139.7615 },
    ];
    const merged = mergeGourmetLists(primary, secondary);
    expect(merged.map((m) => m.id)).toEqual(['g1', 'g3']);
  });

  it('parses valid backup JSON and rejects corrupted payloads', () => {
    const state = buildDefaultState();
    const wrapped = JSON.stringify({ app: 'Global Travel Pro', schemaVersion: 2, data: state });
    const parsed = parseImportedBackupJson(wrapped);
    expect(parsed).not.toBeNull();
    expect(parsed?.trips.length).toBe(state.trips.length);
    expect(parseImportedBackupJson('not json')).toBeNull();
    expect(parseImportedBackupJson(JSON.stringify({ trips: [] }))).toBeNull();
  });
});

describe('country-aware smart packing engine', () => {
  it('includes Japan-specific essentials for JP trips', () => {
    const list = generateSmartPackingList({
      days: 6,
      country: 'JP',
      weatherMode: 'cool',
      rainProbPct: 45,
      activities: ['cityWalk', 'shopping'],
      laundry: false,
    });
    const ids = new Set(list.map((i) => i.id));
    expect(ids.has('pk_vjw')).toBe(true);
    expect(ids.has('pk_ic')).toBe(true);
    expect(ids.has('pk_visa')).toBe(false);
    const powerBank = list.find((i) => i.id === 'pk_powerbank');
    expect(powerBank?.bag).toBe('carry_on');
  });

  it('substitutes global essentials for non-JP trips and caps clothing when laundry is enabled', () => {
    const noLaundry = generateSmartPackingList({
      days: 10,
      country: 'FR',
      weatherMode: 'hot',
      maxTempC: 29,
      rainProbPct: 10,
      laundry: false,
    });
    const withLaundry = generateSmartPackingList({
      days: 10,
      country: 'FR',
      weatherMode: 'hot',
      maxTempC: 29,
      rainProbPct: 10,
      laundry: true,
    });
    const ids = new Set(noLaundry.map((i) => i.id));
    expect(ids.has('pk_visa')).toBe(true);
    expect(ids.has('pk_insurance')).toBe(true);
    expect(ids.has('pk_adapter')).toBe(true);
    expect(ids.has('pk_vjw')).toBe(false);

    const topsNoLaundry = noLaundry.find((i) => i.id === 'pk_tops')?.qty ?? 0;
    const topsLaundry = withLaundry.find((i) => i.id === 'pk_tops')?.qty ?? 0;
    expect(topsLaundry).toBeLessThan(topsNoLaundry);
    expect(topsLaundry).toBe(7);
  });
});
