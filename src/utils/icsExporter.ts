import type { Trip } from '../types/travel';

const COUNTRY_TIMEZONE_MAP: Record<string, string> = {
  JP: 'Asia/Tokyo',
  KR: 'Asia/Seoul',
  HK: 'Asia/Hong_Kong',
  MO: 'Asia/Macau',
  TW: 'Asia/Taipei',
  CN: 'Asia/Shanghai',
  SG: 'Asia/Singapore',
  TH: 'Asia/Bangkok',
  MY: 'Asia/Kuala_Lumpur',
  VN: 'Asia/Ho_Chi_Minh',
  ID: 'Asia/Makassar',
  PH: 'Asia/Manila',
  GB: 'Europe/London',
  FR: 'Europe/Paris',
  IT: 'Europe/Rome',
  CH: 'Europe/Zurich',
  DE: 'Europe/Berlin',
  ES: 'Europe/Madrid',
  NL: 'Europe/Amsterdam',
  GR: 'Europe/Athens',
  IS: 'Atlantic/Reykjavik',
  AT: 'Europe/Vienna',
  EU: 'Europe/Paris',
  US: 'America/New_York',
  CA: 'America/Vancouver',
  AU: 'Australia/Sydney',
  NZ: 'Pacific/Auckland',
  AE: 'Asia/Dubai',
  TR: 'Europe/Istanbul',
};

export interface ParsedTimeHm {
  h: number;
  m: number;
}

export interface ExportableCalendarCounts {
  stops: number;
  flights: number;
  hotels: number;
}

export interface IcsExportOptions {
  includeStops?: boolean;
  includeFlights?: boolean;
  includeHotels?: boolean;
}

export interface BuildTripIcsResult {
  icsText: string;
  eventCount: number;
  timezone: string;
  filename: string;
}

interface DateTimeParts {
  ymd: string;
  h: number;
  m: number;
}

function asOptionalText(value: unknown): string {
  return value == null ? '' : String(value);
}

export function getTripTimezone(country = 'JP'): string {
  const code = String(country || 'JP').toUpperCase();
  return COUNTRY_TIMEZONE_MAP[code] || 'UTC';
}

export function escapeIcsText(value: unknown): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function utf8ByteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

/**
 * RFC 5545 line folding at max 75 octets per line, preserving UTF-8 code points.
 */
export function foldIcsLine(line: string): string {
  if (utf8ByteLength(line) <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of line) {
    const chBytes = utf8ByteLength(ch);
    const limit = parts.length === 0 ? 75 : 74; // leading space takes 1 byte
    if (currentBytes + chBytes > limit && current.length > 0) {
      parts.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }
  if (current.length > 0) parts.push(current);
  return parts.join('\r\n ');
}

function pad2(num: number): string {
  return String(Math.floor(Math.max(0, num))).padStart(2, '0');
}

function normalizeYmd(ymd: string | null | undefined): string | null {
  const m = String(ymd || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  return `${m[1]}-${pad2(Number(m[2]))}-${pad2(Number(m[3]))}`;
}

function compactYmd(ymd: string): string {
  return ymd.replace(/-/g, '');
}

/**
 * Timezone-safe YYYY-MM-DD + N days using pure UTC integer math.
 */
export function addDaysYmd(ymd: string | null | undefined, offsetDays = 0): string {
  const norm = normalizeYmd(ymd);
  if (!norm) {
    const now = new Date();
    const utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays);
    const d = new Date(utc);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function parseTimeHm(timeStr: string | null | undefined): ParsedTimeHm {
  const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return { h: 10, m: 0 };
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return { h, m: min };
}

function addMinutesToDateTime(
  ymd: string,
  h: number,
  min: number,
  addMin: number,
): DateTimeParts {
  const totalMin = h * 60 + min + Math.max(1, Number(addMin) || 60);
  const dayOffset = Math.floor(totalMin / 1440);
  const remMin = totalMin % 1440;
  return {
    ymd: addDaysYmd(ymd, dayOffset),
    h: Math.floor(remMin / 60),
    m: remMin % 60,
  };
}

function formatIcsLocalDateTime(ymd: string, h: number, m: number): string {
  return `${compactYmd(ymd)}T${pad2(h)}${pad2(m)}00`;
}

function formatUtcStamp(): string {
  const d = new Date();
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`
  );
}

function sanitizeFileSlug(title: string | null | undefined): string {
  const clean = String(title || 'jp-trip')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 40);
  return clean || 'jp-trip';
}

export function countExportableCalendarItems(
  trip: Trip | null | undefined,
): ExportableCalendarCounts {
  if (!trip) return { stops: 0, flights: 0, hotels: 0 };
  const stops = (trip.days || []).reduce((acc, d) => acc + (d.stops?.length || 0), 0);
  const flights = (trip.flights || []).reduce(
    (acc, fl) => acc + (fl.date ? 1 : 0) + (fl.returnDate ? 1 : 0),
    0,
  );
  const hotels = (trip.accommodations || []).filter((h) => Boolean(h.checkIn)).length;
  return { stops, flights, hotels };
}

export function buildTripIcs(
  trip: Trip | null | undefined,
  options: IcsExportOptions = { includeStops: true, includeFlights: true, includeHotels: true },
): BuildTripIcsResult {
  const includeStops = options?.includeStops !== false;
  const includeFlights = options?.includeFlights !== false;
  const includeHotels = options?.includeHotels !== false;

  const timezone = getTripTimezone(trip?.country);
  const dtStamp = formatUtcStamp();
  const baseStartDate = normalizeYmd(trip?.startDate) || addDaysYmd('', 0);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Global Travel Pro//v3.0.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(trip?.title || 'Global Travel Pro Trip')}`,
    `X-WR-TIMEZONE:${timezone}`,
  ];

  let eventCount = 0;
  const tripIdPart = String(trip?.id || 'trip').replace(/[^a-zA-Z0-9_-]/g, '');

  // 1. Daily Stops
  if (includeStops) {
    (trip?.days || []).forEach((day, dIdx) => {
      const dayYmd = normalizeYmd(day?.date) || addDaysYmd(baseStartDate, dIdx);
      (day?.stops || []).forEach((stop, sIdx) => {
        if (!stop?.name) return;
        const { h, m } = parseTimeHm(stop.time);
        const stayMin = Math.max(15, Number(stop.stayMin) || 60);
        const end = addMinutesToDateTime(dayYmd, h, m, stayMin);

        const descParts: string[] = [];
        if (stop.category) descParts.push(`Category: ${stop.category}`);
        if (stop.bookingCode) descParts.push(`Booking: ${stop.bookingCode}`);
        if (Number(stop.estJpy) > 0) descParts.push(`Est. JPY: ${Math.round(Number(stop.estJpy))}`);
        if (stop.notes) descParts.push(String(stop.notes).trim());

        const stopIdPart = String(stop.id || `d${dIdx}s${sIdx}`).replace(/[^a-zA-Z0-9_-]/g, '');
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:stop-${tripIdPart}-${stopIdPart}@jptravelpro.local`);
        lines.push(`DTSTAMP:${dtStamp}`);
        lines.push(`DTSTART;TZID=${timezone}:${formatIcsLocalDateTime(dayYmd, h, m)}`);
        lines.push(`DTEND;TZID=${timezone}:${formatIcsLocalDateTime(end.ymd, end.h, end.m)}`);
        lines.push(`SUMMARY:${escapeIcsText(`[Day ${dIdx + 1}] ${String(stop.name)}`)}`);
        lines.push(`LOCATION:${escapeIcsText(stop.name)}`);
        if (Number.isFinite(Number(stop.lat)) && Number.isFinite(Number(stop.lng))) {
          lines.push(`GEO:${Number(stop.lat).toFixed(6)};${Number(stop.lng).toFixed(6)}`);
        }
        if (descParts.length > 0) {
          lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
        }
        lines.push('END:VEVENT');
        eventCount += 1;
      });
    });
  }

  // 2. Flights (Outbound & Return)
  if (includeFlights) {
    (trip?.flights || []).forEach((fl, fIdx) => {
      const flIdPart = String(fl.id || `fl${fIdx}`).replace(/[^a-zA-Z0-9_-]/g, '');
      const descParts: string[] = [];
      if (fl.airline) descParts.push(`Airline: ${fl.airline}`);
      if (fl.status) {
        const delaySuffix =
          fl.status === 'delayed' && Number(fl.delayMin) > 0 ? ` (+${Number(fl.delayMin)}m)` : '';
        descParts.push(`Status: ${String(fl.status)}${delaySuffix}`);
      }
      if (fl.terminal) descParts.push(`Terminal: ${String(fl.terminal)}`);
      if (fl.gate) descParts.push(`Gate: ${String(fl.gate)}`);
      if (fl.aircraftType) descParts.push(`Aircraft: ${String(fl.aircraftType)}`);
      if (fl.bookingRef) descParts.push(`Ref: ${fl.bookingRef}`);
      if (fl.notes) descParts.push(String(fl.notes).trim());

      const pushFlightEvent = (
        suffix: string,
        dateStr: string | undefined,
        depTime: string | undefined,
        arrTime: string | undefined,
        fromCode: string | undefined,
        toCode: string | undefined,
      ): void => {
        const ymd = normalizeYmd(dateStr);
        if (!ymd) return;
        const dep = parseTimeHm(depTime || '09:00');
        let endInfo: DateTimeParts;
        if (arrTime) {
          const arr = parseTimeHm(arrTime);
          const depTotal = dep.h * 60 + dep.m;
          const arrTotal = arr.h * 60 + arr.m;
          const overnight = arrTotal <= depTotal ? 1 : 0;
          endInfo = { ymd: addDaysYmd(ymd, overnight), h: arr.h, m: arr.m };
        } else {
          endInfo = addMinutesToDateTime(ymd, dep.h, dep.m, 180);
        }

        const routeText = [fromCode, toCode].filter(Boolean).join(' → ');
        const summary = `✈ ${[fl.flightNo, routeText].filter(Boolean).join(' ')}`.trim();

        lines.push('BEGIN:VEVENT');
        lines.push(`UID:flight-${tripIdPart}-${flIdPart}-${suffix}@jptravelpro.local`);
        lines.push(`DTSTAMP:${dtStamp}`);
        lines.push(`DTSTART;TZID=${timezone}:${formatIcsLocalDateTime(ymd, dep.h, dep.m)}`);
        lines.push(`DTEND;TZID=${timezone}:${formatIcsLocalDateTime(endInfo.ymd, endInfo.h, endInfo.m)}`);
        lines.push(`SUMMARY:${escapeIcsText(summary)}`);
        if (fromCode) lines.push(`LOCATION:${escapeIcsText(fromCode)}`);
        if (descParts.length > 0) {
          lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
        }
        lines.push('END:VEVENT');
        eventCount += 1;
      };

      const fromCode = asOptionalText(fl.from) || undefined;
      const toCode = asOptionalText(fl.to) || undefined;
      pushFlightEvent('out', fl.date, fl.depTime, fl.arrTime, fromCode, toCode);
      if (fl.returnDate) {
        pushFlightEvent(
          'ret',
          asOptionalText(fl.returnDate) || undefined,
          asOptionalText(fl.returnDepTime) || undefined,
          asOptionalText(fl.returnArrTime) || undefined,
          toCode,
          fromCode,
        );
      }
    });
  }

  // 3. Accommodations (All-day events)
  if (includeHotels) {
    (trip?.accommodations || []).forEach((acc, aIdx) => {
      const checkInYmd = normalizeYmd(acc.checkIn);
      if (!checkInYmd || !acc?.name) return;
      const rawCheckOut = normalizeYmd(acc.checkOut);
      // RFC 5545 VALUE=DATE DTEND is exclusive; ensure DTEND > DTSTART.
      const checkOutYmd =
        rawCheckOut && rawCheckOut > checkInYmd ? rawCheckOut : addDaysYmd(checkInYmd, 1);

      const descParts = [`Check-in: ${checkInYmd}`, `Check-out: ${checkOutYmd}`];
      if (Number(acc.priceHkd) > 0) descParts.push(`Price HKD: ${Math.round(Number(acc.priceHkd))}`);

      const accIdPart = String(acc.id || `acc${aIdx}`).replace(/[^a-zA-Z0-9_-]/g, '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:hotel-${tripIdPart}-${accIdPart}@jptravelpro.local`);
      lines.push(`DTSTAMP:${dtStamp}`);
      lines.push(`DTSTART;VALUE=DATE:${compactYmd(checkInYmd)}`);
      lines.push(`DTEND;VALUE=DATE:${compactYmd(checkOutYmd)}`);
      lines.push(`SUMMARY:${escapeIcsText(`🏨 ${acc.name}`)}`);
      lines.push(`LOCATION:${escapeIcsText(acc.address || acc.name)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
      lines.push('END:VEVENT');
      eventCount += 1;
    });
  }

  lines.push('END:VCALENDAR');
  const icsText = `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  const filename = `${sanitizeFileSlug(trip?.title)}-${baseStartDate}.ics`;

  return { icsText, eventCount, timezone, filename };
}

export function downloadTripIcs(
  trip: Trip | null | undefined,
  options?: IcsExportOptions,
): BuildTripIcsResult {
  const result = buildTripIcs(trip, options);
  if (result.eventCount === 0) return result;
  const blob = new Blob([result.icsText], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return result;
}
