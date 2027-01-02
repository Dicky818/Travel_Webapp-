import { describe, expect, it } from 'vitest';
import type { Stop, Trip } from '../types/travel';
import {
  dayHasPlanBStops,
  diagnoseDayItinerary,
  formatMinutesToTime,
  getEffectiveTripForPlanB,
  optimizeDayRoute2Opt,
  parseTimeToMinutes,
  resolveStopForPlanB,
} from '../utils/itineraryDiagnostics';
import { buildWalkingNavLinks, computeNowModeState } from '../utils/nowModeEngine';
import { parseUrlQueryState } from '../utils/urlState';
import {
  decryptVaultArchive,
  encryptVaultArchive,
  generateRecoveryKey,
  isValidSixDigitPin,
  openVaultDocPayload,
  recoverVaultWithRecoveryKey,
  sealVaultDocPayload,
  setupVaultPinEncryption,
  unlockVaultWithPin,
} from '../utils/vaultCrypto';

function makeStop(overrides: Partial<Stop> & { id: string; name: string }): Stop {
  return {
    lat: 35.6812,
    lng: 139.7671,
    time: '10:00',
    stayMin: 60,
    modeFromPrev: 'rail',
    ...overrides,
  };
}

describe('Phase 3: Smart Itinerary Diagnostics & Opening Hours', () => {
  it('parses and formats HH:MM time values safely', () => {
    expect(parseTimeToMinutes('09:30')).toBe(570);
    expect(parseTimeToMinutes('23:59')).toBe(1439);
    expect(parseTimeToMinutes('25:00')).toBeNull();
    expect(parseTimeToMinutes('')).toBeNull();
    expect(formatMinutesToTime(570)).toBe('09:30');
    expect(formatMinutesToTime(0)).toBe('00:00');
  });

  it('detects time overlaps, transit conflicts, and opening/closing risks', () => {
    const stops: Stop[] = [
      makeStop({
        id: 's1',
        name: 'Early Shrine',
        time: '08:00',
        stayMin: 90,
        openTime: '09:00',
        closeTime: '17:00',
        lat: 35.7148,
        lng: 139.7967,
      }),
      // Overlaps with s1 (08:00 + 90m = 09:30 > 09:00)
      makeStop({
        id: 's2',
        name: 'Overlap Cafe',
        time: '09:00',
        stayMin: 60,
        lat: 35.7101,
        lng: 139.8107,
      }),
      // Far away (Shinjuku ~12km on walk mode) with only 10 min gap after 10:00
      makeStop({
        id: 's3',
        name: 'Distant Park',
        time: '10:10',
        stayMin: 60,
        modeFromPrev: 'walk',
        lat: 35.6895,
        lng: 139.6917,
      }),
      // Arrives after closing time
      makeStop({
        id: 's4',
        name: 'Closed Museum',
        time: '18:30',
        stayMin: 60,
        openTime: '10:00',
        closeTime: '18:00',
        lat: 35.685,
        lng: 139.7,
      }),
    ];

    const diag = diagnoseDayItinerary(stops);
    expect(diag.errorCount).toBeGreaterThanOrEqual(2);
    expect(diag.warnCount).toBeGreaterThanOrEqual(1);
    expect(diag.issuesByStopId.s1.some((i) => i.kind === 'before_open')).toBe(true);
    expect(diag.issuesByStopId.s2.some((i) => i.kind === 'overlap')).toBe(true);
    expect(diag.issuesByStopId.s3.some((i) => i.kind === 'transit_conflict')).toBe(true);
    expect(diag.issuesByStopId.s4.some((i) => i.kind === 'after_close')).toBe(true);
  });
});

describe('Phase 3: 2-opt TSP Single-Day Optimizer & Rainy-Day Plan B', () => {
  it('optimizes a crossed route while locking first and last stops', () => {
    const crossed: Stop[] = [
      makeStop({ id: 'start', name: 'Start Hotel', lat: 35.65, lng: 139.7 }),
      makeStop({ id: 'far_north', name: 'Far North', lat: 35.75, lng: 139.82 }),
      makeStop({ id: 'near_south', name: 'Near South', lat: 35.66, lng: 139.71 }),
      makeStop({ id: 'mid_east', name: 'Mid East', lat: 35.7, lng: 139.78 }),
      makeStop({ id: 'end', name: 'End Hotel', lat: 35.76, lng: 139.83 }),
    ];

    const preview = optimizeDayRoute2Opt(crossed);
    expect(preview.canOptimize).toBe(true);
    expect(preview.optimizedKm).toBeLessThan(preview.originalKm);
    expect(preview.savedKm).toBeGreaterThan(1);
    // Endpoints MUST remain strictly locked
    expect(preview.optimizedStops[0].id).toBe('start');
    expect(preview.optimizedStops[preview.optimizedStops.length - 1].id).toBe('end');
  });

  it('does not optimize days with fewer than 4 stops', () => {
    const shortDay = [
      makeStop({ id: 'a', name: 'A', lat: 35.65, lng: 139.7 }),
      makeStop({ id: 'b', name: 'B', lat: 35.75, lng: 139.8 }),
      makeStop({ id: 'c', name: 'C', lat: 35.68, lng: 139.74 }),
    ];
    const preview = optimizeDayRoute2Opt(shortDay);
    expect(preview.canOptimize).toBe(false);
  });

  it('swaps venues and coordinates cleanly when Rainy-Day Plan B is enabled', () => {
    const outdoor = makeStop({
      id: 'st_sensoji',
      name: 'Senso-ji Temple',
      category: 'sight',
      lat: 35.7148,
      lng: 139.7967,
      notes: 'Outdoor walk',
      planB: {
        name: 'Sumida Aquarium',
        category: 'sight',
        lat: 35.7099,
        lng: 139.8096,
        notes: '100% indoor rainy backup',
      },
    });

    const swapped = resolveStopForPlanB(outdoor, true);
    expect(swapped.name).toBe('Sumida Aquarium');
    expect(swapped.lat).toBeCloseTo(35.7099, 4);
    expect(swapped.planBActive).toBe(true);

    const trip: Trip = {
      id: 't_pb',
      title: 'Tokyo',
      country: 'JP',
      members: ['Alex'],
      days: [{ id: 'd1', title: 'Day 1', stops: [outdoor] }],
    };
    expect(dayHasPlanBStops(trip.days[0])).toBe(true);
    const effective = getEffectiveTripForPlanB(trip, { d1: true });
    expect(effective?.days[0].stops[0].name).toBe('Sumida Aquarium');
  });
});

describe('Phase 3: Now Mode Dashboard Engine & URL Deep-Links', () => {
  const sampleTrip: Trip = {
    id: 'trip_now',
    title: 'Tokyo Winter',
    country: 'JP',
    members: ['Alex'],
    startDate: '2027-02-10',
    flights: [{ id: 'fl1', flightNo: 'CX504', date: '2027-02-10' }],
    days: [
      {
        id: 'd1',
        title: 'Day 1 Arrival',
        stops: [
          makeStop({ id: 'a1', name: 'Airport Express', time: '09:00', stayMin: 60 }),
          makeStop({ id: 'a2', name: 'Senso-ji', time: '11:00', stayMin: 90 }),
          makeStop({ id: 'a3', name: 'Skytree', time: '14:00', stayMin: 120 }),
        ],
      },
      {
        id: 'd2',
        title: 'Day 2 Shibuya',
        stops: [makeStop({ id: 'b1', name: 'Meiji Shrine', time: '10:00', stayMin: 60 })],
      },
    ],
  };

  it('computes pre_trip countdown and simulated Day 1 preview', () => {
    const pre = computeNowModeState(sampleTrip, { now: new Date('2027-02-05T10:00:00') });
    expect(pre.phase).toBe('pre_trip');
    expect(pre.daysUntilStart).toBe(5);
    expect(pre.isSimulating).toBe(true);
    expect(pre.activeDayIndex).toBe(0);
    // Default simulation clock is 11:15 -> inside Senso-ji (11:00–12:30)
    expect(pre.currentStop?.id).toBe('a2');
    expect(pre.nextStop?.id).toBe('a3');
  });

  it('detects in_trip phase, current/next stop, today flights, and walking nav links', () => {
    const live = computeNowModeState(sampleTrip, { now: new Date('2027-02-10T11:30:00') });
    expect(live.phase).toBe('in_trip');
    expect(live.isSimulating).toBe(false);
    expect(live.activeDayIndex).toBe(0);
    expect(live.currentStop?.id).toBe('a2');
    expect(live.minutesRemainingAtCurrent).toBe(60);
    expect(live.nextStop?.id).toBe('a3');
    expect(live.minutesToNextStop).toBe(150);
    expect(live.todayFlights.length).toBe(1);

    const nav = buildWalkingNavLinks(live.nextStop);
    expect(nav?.googleMapsUrl).toContain('travelmode=walking');
    expect(nav?.appleMapsUrl).toContain('dirflg=w');
  });

  it('parses ?tab=now and ?vault=1 query parameters', () => {
    const q = parseUrlQueryState('?tab=now&vault=1');
    expect(q.tab).toBe('now');
    expect(q.openVault).toBe(true);
  });
});

describe('Phase 3: AES-GCM-256 Travel Vault Cryptography', () => {
  it('generates unambiguous 12-char recovery keys and validates 6-digit PINs', () => {
    const key = generateRecoveryKey();
    expect(key).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(isValidSixDigitPin('123456')).toBe(true);
    expect(isValidSixDigitPin('12345')).toBe(false);
    expect(isValidSixDigitPin('12ab56')).toBe(false);
  });

  it('encrypts documents under PIN-wrapped DEK, rejects wrong PIN, and recovers via Recovery Key', async () => {
    const { config, dek, recoveryKey } = await setupVaultPinEncryption('246810', 5);
    expect(config.pinEnabled).toBe(true);

    // Wrong PIN must fail
    const badKey = await unlockVaultWithPin(config, '000000');
    expect(badKey).toBeNull();

    // Correct PIN unlocks DEK
    const goodKey = await unlockVaultWithPin(config, '246810');
    expect(goodKey).not.toBeNull();

    // Encrypt & decrypt document payload
    const secretBytes = new TextEncoder().encode('BOARDING-PASS-CX504-SEAT-14A');
    const sealed = await sealVaultDocPayload(
      {
        id: 'doc_1',
        tripId: 'trip_now',
        category: 'boarding_pass',
        title: 'CX504 Boarding Pass',
        refCode: 'PNR888',
        docDate: '2027-02-10',
        notes: 'Gate 23',
        mimeType: 'text/plain',
        fileName: 'cx504.txt',
        sizeBytes: secretBytes.byteLength,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      new Uint8Array(secretBytes),
      dek,
    );
    expect(sealed.encrypted).toBe(true);
    expect(sealed.plainPayloadB64).toBeUndefined();
    expect(sealed.ciphertextB64).toBeTruthy();

    const opened = await openVaultDocPayload(sealed, goodKey);
    expect(new TextDecoder().decode(opened)).toBe('BOARDING-PASS-CX504-SEAT-14A');

    // Recover Vault with Recovery Key and rotate PIN to 654321
    const badRecovery = await recoverVaultWithRecoveryKey(config, 'AAAA-BBBB-CCCC', '654321');
    expect(badRecovery).toBeNull();

    const recovered = await recoverVaultWithRecoveryKey(config, recoveryKey, '654321');
    expect(recovered).not.toBeNull();
    const reopened = await openVaultDocPayload(sealed, recovered!.dek);
    expect(new TextDecoder().decode(reopened)).toBe('BOARDING-PASS-CX504-SEAT-14A');

    // New PIN works; old PIN no longer unlocks
    expect(await unlockVaultWithPin(recovered!.config, '246810')).toBeNull();
    expect(await unlockVaultWithPin(recovered!.config, '654321')).not.toBeNull();

    // Standalone encrypted .gtp-vault export/import round-trip
    const archive = await encryptVaultArchive([sealed], recovered!.dek, 'my-trip-secret');
    expect(archive.format).toBe('gtp-vault-v1');
    await expect(
      decryptVaultArchive(JSON.stringify(archive), 'wrong-passphrase', null),
    ).rejects.toThrow();

    const restoredDocs = await decryptVaultArchive(
      JSON.stringify(archive),
      'my-trip-secret',
      recovered!.dek,
    );
    expect(restoredDocs.length).toBe(1);
    const restoredText = new TextDecoder().decode(
      await openVaultDocPayload(restoredDocs[0], recovered!.dek),
    );
    expect(restoredText).toBe('BOARDING-PASS-CX504-SEAT-14A');
  });
});
