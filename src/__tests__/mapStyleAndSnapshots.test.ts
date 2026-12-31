import { describe, expect, it } from 'vitest';
import { createSeedTrips } from '../data/seedTrips';
import {
  buildFlightArcsGeoJson,
  buildVisitedCountriesGeoJson,
} from '../utils/mapStyleBuilder';
import { loadWorldCountriesGeoJson } from '../utils/passportEngine';
import { createTripSnapshot, diffSnapshots } from '../utils/snapshots';

describe('mapStyleBuilder & trip snapshots', () => {
  it('builds visited & planned choropleth features from 181-country GeoJSON', async () => {
    const worldFc = await loadWorldCountriesGeoJson();
    const fc = buildVisitedCountriesGeoJson(worldFc, ['JP', 'HK'], ['FR', 'JP']);
    const isoMap = new Map(
      fc.features.map((f) => [String(f.properties?.iso || ''), f.properties]),
    );
    expect(isoMap.get('JP')?.status).toBe('visited');
    expect(isoMap.get('HK')?.status).toBe('visited');
    expect(isoMap.get('FR')?.status).toBe('planned');
  });

  it('interpolates curved great-circle flight arcs', () => {
    const fc = buildFlightArcsGeoJson([
      {
        id: 'arc_1',
        label: 'HKG -> NRT',
        fromLat: 22.308,
        fromLng: 113.9185,
        toLat: 35.772,
        toLng: 140.3929,
      },
    ]);
    expect(fc.features.length).toBe(1);
    const geom = fc.features[0].geometry as GeoJSON.LineString;
    expect(geom.coordinates.length).toBeGreaterThan(10);
  });

  it('creates isolated trip snapshots without nesting snapshots and diffs stop changes', () => {
    const [trip] = createSeedTrips();
    const snap = createTripSnapshot(trip, 'Baseline', false);
    expect('snapshots' in snap.payload).toBe(false);

    const modified = {
      ...trip,
      days: trip.days.map((d, idx) =>
        idx === 0
          ? {
              ...d,
              stops: [
                ...d.stops,
                { id: 'st_new', name: 'Tokyo Tower', lat: 35.6586, lng: 139.7454 },
              ],
            }
          : d,
      ),
    };
    const diff = diffSnapshots(snap.payload, modified, { JPY: 20 });
    expect(diff.addedStops).toContain('Tokyo Tower');
    expect(diff.removedStops.length).toBe(0);
  });
});
