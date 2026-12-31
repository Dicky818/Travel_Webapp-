import { describe, expect, it } from 'vitest';
import { escapeHtml, haversineKm } from '../utils/geo';
import { parseFormattedNoteLines } from '../utils/noteFormatter';
import { loadWorldCountriesGeoJson } from '../utils/passportEngine';
import {
  clusterPhotosIntoTrips,
  findCountryForCoords,
  interpolateMissingPhotoCoords,
} from '../utils/photoFootprints';

describe('geo & noteFormatter utilities', () => {
  it('computes accurate great-circle distance and escapes HTML safely', () => {
    const km = haversineKm([35.6812, 139.7671], [34.7025, 135.4959]); // Tokyo -> Osaka
    expect(km).toBeGreaterThan(390);
    expect(km).toBeLessThan(420);
    expect(escapeHtml('<script>"alert&1"</script>')).toBe(
      '&lt;script&gt;&quot;alert&amp;1&quot;&lt;/script&gt;',
    );
  });

  it('splits multiline itinerary notes with semantic emoji prefixes without duplication', () => {
    const lines = parseFormattedNoteLines('🎫 已訂票\n推薦必吃拉麵 https://example.com');
    expect(lines.length).toBe(2);
    expect(lines[0].text.startsWith('🎫')).toBe(true);
    expect(lines[0].text.startsWith('🎫 🎫')).toBe(false);
    expect(lines[1].parts.some((p) => p.type === 'url' && p.value === 'https://example.com')).toBe(
      true,
    );
  });
});

describe('smart EXIF photo interpolation, offline country lookup & clustering', () => {
  it('interpolates GPS-less photos within 4 hours and skips photos outside the window', () => {
    const photos = [
      { id: 'p1', name: 'a.jpg', lat: 34.9949, lng: 135.785, takenAt: '2026-11-10T10:00:00Z' },
      { id: 'p2', name: 'b.jpg', lat: null, lng: null, takenAt: '2026-11-10T11:00:00Z' },
      { id: 'p3', name: 'c.jpg', lat: 35.0049, lng: 135.785, takenAt: '2026-11-10T12:00:00Z' },
      { id: 'p4', name: 'd.jpg', lat: null, lng: null, takenAt: '2026-11-10T20:30:00Z' },
    ];
    const result = interpolateMissingPhotoCoords(photos, 4);
    expect(result[1].inferredLocation).toBe(true);
    expect(result[1].lat).toBeCloseTo(34.9999, 3);
    expect(result[3].lat).toBeNull();
  });

  it('resolves offline countries from 181-country Natural Earth GeoJSON and clusters trips', async () => {
    const worldFc = await loadWorldCountriesGeoJson();
    expect(findCountryForCoords(35.6812, 139.7671, worldFc)?.iso).toBe('JP');
    expect(findCountryForCoords(22.3193, 114.1694, worldFc)?.iso).toBe('HK');
    expect(findCountryForCoords(48.8566, 2.3522, worldFc)?.iso).toBe('FR');

    const { trips } = clusterPhotosIntoTrips(
      [
        { id: 'p1', name: '1.jpg', lat: 34.9949, lng: 135.785, takenAt: '2026-11-10T10:00:00Z' },
        { id: 'p2', name: '2.jpg', lat: 34.9951, lng: 135.7852, takenAt: '2026-11-10T10:25:00Z' },
        { id: 'p3', name: '3.jpg', lat: 48.8584, lng: 2.2945, takenAt: '2026-12-01T14:00:00Z' },
      ],
      { worldFc },
    );
    expect(trips.length).toBe(2);
    expect(trips[0].country).toBe('JP');
    expect(trips[0].spots.length).toBe(1);
    expect(trips[0].spots[0].photoCount).toBe(2);
    expect(trips[1].country).toBe('FR');
  });
});
