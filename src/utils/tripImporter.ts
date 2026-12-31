import type {
  AccommodationRecord,
  AppState,
  ExpenseRecord,
  FlightRecord,
  Stop,
  Trip,
  TripDay,
  WishlistItem,
} from '../types/travel';
import { haversineKm } from './geo';
import { formatNoteToMultilineText } from './noteFormatter';
import { generateSmartPackingList } from './packingEngine';

export interface CountryCurrencyInfo {
  code: string;
  label: string;
}

export interface ExternalItineraryItem {
  Itinerary_ID?: string;
  Day_Number?: number | string;
  Date?: string;
  Sort_Order?: number | string;
  Activity_Name?: string;
  Activity?: string;
  Note?: string;
  Location?: string;
  Lat?: number | string | null;
  Lng?: number | string | null;
  Time?: string;
  [key: string]: unknown;
}

export interface ExternalAlternativeItem {
  Alt_ID?: string;
  Activity_Name?: string;
  Activity?: string;
  Note?: string;
  Location?: string;
  Lat?: number | string | null;
  Lng?: number | string | null;
  Time?: string;
  [key: string]: unknown;
}

export interface ExternalFlightItem {
  Flight_ID?: string;
  Flight_No?: string;
  Airline?: string;
  Departure_Location?: string;
  Arrival_Location?: string;
  Flight_Date?: string;
  Departure_Time?: string;
  Arrival_Time?: string;
  Landing_Time?: string;
  Arrival_Date?: string;
  Status?: string;
  [key: string]: unknown;
}

export interface ExternalAccommodationItem {
  Accommodation_ID?: string;
  Name?: string;
  Address?: string;
  Check_In_Date?: string;
  Check_Out_Date?: string;
  Price?: number | string;
  [key: string]: unknown;
}

export interface ExternalExpenseItem {
  Expense_ID?: string;
  Payer?: string;
  Splitters?: string;
  Flight_No?: string;
  Airline?: string;
  Departure_Location?: string;
  Arrival_Location?: string;
  Flight_Date?: string;
  Departure_Time?: string;
  Landing_Time?: string;
  Arrival_Date?: string;
  Arrival_Time?: string;
  Return_Landing_Time?: string;
  Flight_Status?: string;
  Is_Booking?: boolean | number | string;
  Accommodation_Name?: string;
  Accommodation_Address?: string;
  Check_In_Date?: string;
  Check_Out_Date?: string;
  Date?: string;
  Original_Amount?: number | string;
  Base_Amount?: number | string;
  Currency?: string;
  Main_Category?: string;
  Sub_Category?: string;
  Note?: string;
  Is_Settled?: boolean | number | string;
  Created_At?: string;
  [key: string]: unknown;
}

export interface ExternalTripRaw {
  tripId?: string;
  tripTitle?: string;
  region?: string;
  country?: string;
  defaultCurrency?: string;
  itinerary?: ExternalItineraryItem[];
  alternatives?: ExternalAlternativeItem[];
  expenses?: ExternalExpenseItem[];
  flights?: ExternalFlightItem[];
  accommodations?: ExternalAccommodationItem[];
  days?: unknown;
  [key: string]: unknown;
}

export type ExtractedJsonTripsResult =
  | { mode: 'merge_trips'; trips: Trip[] }
  | { mode: 'full_backup'; data: Partial<AppState> & { trips: Trip[] } };

interface TripMeta {
  title: string;
  region: string;
  country: string;
  defaultCurrency: string;
}

interface NormalizedExternalStop {
  id: string;
  dayNumber: number;
  date: string;
  sortOrder: number;
  name: string;
  category: string;
  time: string;
  stayMin: number;
  lat: number | null;
  lng: number | null;
  estJpy: number;
  bookingCode: string;
  notes: string;
  modeFromPrev: string;
}

export const COUNTRY_CURRENCY_MAP: Record<string, CountryCurrencyInfo> = {
  JP: { code: 'JPY', label: 'Japan / 日本 (JPY)' },
  KR: { code: 'KRW', label: 'South Korea / 韓國 (KRW)' },
  TW: { code: 'TWD', label: 'Taiwan / 台灣 (TWD)' },
  CN: { code: 'CNY', label: 'China / 中國內地 (CNY)' },
  HK: { code: 'HKD', label: 'Hong Kong / 香港 (HKD)' },
  MO: { code: 'MOP', label: 'Macau / 澳門 (MOP)' },
  TH: { code: 'THB', label: 'Thailand / 泰國 (THB)' },
  SG: { code: 'SGD', label: 'Singapore / 新加坡 (SGD)' },
  MY: { code: 'MYR', label: 'Malaysia / 馬來西亞 (MYR)' },
  VN: { code: 'VND', label: 'Vietnam / 越南 (VND)' },
  ID: { code: 'IDR', label: 'Indonesia / 印尼 (IDR)' },
  PH: { code: 'PHP', label: 'Philippines / 菲律賓 (PHP)' },
  GB: { code: 'GBP', label: 'United Kingdom / 英國 (GBP)' },
  FR: { code: 'EUR', label: 'France / 法國 (EUR)' },
  IT: { code: 'EUR', label: 'Italy / 義大利 (EUR)' },
  CH: { code: 'CHF', label: 'Switzerland / 瑞士 (CHF)' },
  DE: { code: 'EUR', label: 'Germany / 德國 (EUR)' },
  ES: { code: 'EUR', label: 'Spain / 西班牙 (EUR)' },
  NL: { code: 'EUR', label: 'Netherlands / 荷蘭 (EUR)' },
  GR: { code: 'EUR', label: 'Greece / 希臘 (EUR)' },
  IS: { code: 'ISK', label: 'Iceland / 冰島 (ISK)' },
  AT: { code: 'EUR', label: 'Austria / 奧地利 (EUR)' },
  EU: { code: 'EUR', label: 'Europe / 歐元區 (EUR)' },
  US: { code: 'USD', label: 'United States / 美國 (USD)' },
  CA: { code: 'CAD', label: 'Canada / 加拿大 (CAD)' },
  AU: { code: 'AUD', label: 'Australia / 澳洲 (AUD)' },
  NZ: { code: 'NZD', label: 'New Zealand / 紐西蘭 (NZD)' },
  AE: { code: 'AED', label: 'UAE / 阿聯酋 (AED)' },
  TR: { code: 'TRY', label: 'Türkiye / 土耳其 (TRY)' },
};

export function getDefaultCurrencyForCountry(country: string = 'JP'): string {
  return COUNTRY_CURRENCY_MAP[String(country || 'JP').toUpperCase()]?.code || 'USD';
}

const KNOWN_GEO_PATCH: Record<string, readonly [number, number]> = {
  觀音橋: [29.5754, 106.5306],
  中國三峽博物館: [29.563, 106.5516],
  李子壩輕軌站: [29.5553, 106.5389],
  重慶市規劃展覽館: [29.5673, 106.5974],
  洪崖洞: [29.5621, 106.5795],
  渣滓洞: [29.5758, 106.4337],
  TESTBED2貳廠文創園: [29.5529, 106.5356],
  紅岩革命歷史博物館: [29.5527, 106.506],
  磁器口古鎮: [29.5806, 106.4525],
  獅子灘水電樞紐: [29.9367, 107.1856],
  重慶長風化工廠: [29.8856, 107.1292],
  北倉文創區: [29.5767, 106.5349],
  不夜九街: [29.5784, 106.5396],
  梅田: [34.7025, 135.4959],
  '道頓堀、難波、心斎橋': [34.6687, 135.5013],
  清水寺: [34.9949, 135.785],
  人與防災未來中心: [34.6996, 135.2145],
  難波酒店寄行李: [34.6659, 135.5013],
  '大阪城公園・天守閣': [34.6873, 135.5262],
  'LALAPORT 門真 Outlet': [34.7327, 135.5813],
  天神橋筋商店街: [34.7056, 135.5117],
  浪速之湯: [34.7133, 135.5136],
  '道頓堀・心齋橋': [34.6687, 135.5013],
  '晚餐・燒肉大倉': [34.6937, 135.1955],
  '蟹肉食放題・薩摩牛肉食放題 壽喜燒 松葉蟹・鱈場蟹吃到飽 和牛與螃蟹 三條河原町店': [35.0088, 135.7689],
  三戶室寺附近晚餐: [34.9005, 135.8192],
  平安神宮: [35.016, 135.7824],
  錦市場: [35.005, 135.7649],
  '寺町通 & 新京極古董老街健行': [35.0046, 135.7673],
  '東寺(講堂與金堂內部拜觀)': [34.9806, 135.7478],
  '三十間堂 & 京都國立博物館': [34.9879, 135.7717],
};

const KNOWN_TRIP_META: Record<string, TripMeta> = {
  'f88573cc-1044-41fc-9220-55ac56093b09': {
    title: '北海道冬季自駕 8日 (2027-01)',
    region: 'Sapporo',
    country: 'JP',
    defaultCurrency: 'JPY',
  },
  '54c4b063-732e-41a5-a4a5-593ae3186728': {
    title: '神戶・有馬・大阪・京都 10日 (2026-08)',
    region: 'Osaka',
    country: 'JP',
    defaultCurrency: 'JPY',
  },
  'e3c15d3f-3008-421c-bee7-46b7136ca098': {
    title: '京都・宇治關西 9日 (2026-06)',
    region: 'Kyoto',
    country: 'JP',
    defaultCurrency: 'JPY',
  },
  '17007b89-c58c-46de-b1b5-acee3ec0d349': {
    title: '重慶山城 4日 (2026-10)',
    region: 'Chongqing',
    country: 'CN',
    defaultCurrency: 'CNY',
  },
};

function cleanText(str: unknown): string {
  if (!str || typeof str !== 'string') return '';
  return str.normalize('NFKC').replace(/\r\n/g, '\n').trim();
}

function inferStopCategory(name: string = '', notes: string = ''): string {
  const txt = `${name} ${notes}`.toLowerCase();
  if (/機場|空港|車站|駅|巴士|新幹線|租車|取車|乘車|haruka|skyliner|輕軌/.test(txt)) return 'transit';
  if (/酒店|飯店|民宿|airbnb|check-in|check in|入住|寄行李|御苑/.test(txt)) return 'hotel';
  if (/溫泉|温泉|之湯|湯|onsen/.test(txt)) return 'onsen';
  if (/晚餐|午餐|早餐|拉麵|燒肉|壽司|海鮮|茶屋|市場|放題|居酒屋|咖啡|甜品|食堂|餐廳|食/.test(txt)) return 'food';
  if (/商店街|outlet|shopping|購物|心齋橋|梅田|狸小路|道頓堀|一番街|chiikawa/.test(txt)) return 'shopping';
  return 'sight';
}

function mapExternalExpenseCategory(mainCat: string = '', subCat: string = ''): string {
  const m = cleanText(mainCat);
  const s = cleanText(subCat);
  if (m.includes('餐飲') || /早|午|晚|茶|小食|飲品/.test(s)) return 'food';
  if (m.includes('交通') || /機票|鐵路|巴士|租賃|的士|uber/.test(s.toLowerCase())) return 'transport';
  if (m.includes('住宿') || /酒店|民宿|airbnb/.test(s.toLowerCase())) return 'hotel';
  if (m.includes('購物') || /紀念品|日用品/.test(s)) return 'shopping';
  if (m.includes('景點') || /門票|旅遊團|按摩/.test(s)) return 'ticket';
  return 'misc';
}

function inferRegionAndCountry(
  raw: ExternalTripRaw,
  stops: ReadonlyArray<NormalizedExternalStop>,
): TripMeta {
  const preset = raw.tripId ? KNOWN_TRIP_META[raw.tripId] : undefined;
  if (preset) return preset;

  const textPool = [
    raw.tripTitle,
    raw.region,
    ...stops.slice(0, 8).map((s) => `${s.name} ${s.notes}`),
  ]
    .join(' ')
    .toLowerCase();

  if (raw.country) {
    return {
      title: cleanText(raw.tripTitle) || `${raw.region || 'Imported'} Trip`,
      region: raw.region || 'Tokyo',
      country: raw.country,
      defaultCurrency: raw.defaultCurrency || getDefaultCurrencyForCountry(raw.country),
    };
  }

  if (/重慶|重庆|洪崖洞|磁器口|三峽|成都|上海|北京|深圳|廣州/.test(textPool)) {
    return { title: '重慶山城之旅', region: 'Chongqing', country: 'CN', defaultCurrency: 'CNY' };
  }
  if (/台北|臺北|台中|高雄|台南|九份|台灣|臺灣/.test(textPool)) {
    return { title: '台灣之旅', region: 'Taipei', country: 'TW', defaultCurrency: 'TWD' };
  }
  if (/首爾|釜山|濟州|弘大|明洞|韓國/.test(textPool)) {
    return { title: '韓國之旅', region: 'Seoul', country: 'KR', defaultCurrency: 'KRW' };
  }
  if (/札幌|小樽|新千歲|函館|北海道|薄野/.test(textPool)) {
    return { title: '北海道之旅', region: 'Sapporo', country: 'JP', defaultCurrency: 'JPY' };
  }
  if (/神戶|有馬|大阪|道頓堀|難波|關西/.test(textPool)) {
    return { title: '關西之旅', region: 'Osaka', country: 'JP', defaultCurrency: 'JPY' };
  }
  if (/京都|宇治|伏見|祇園|嵐山/.test(textPool)) {
    return { title: '京都關西之旅', region: 'Kyoto', country: 'JP', defaultCurrency: 'JPY' };
  }
  return { title: '日本行程', region: 'Tokyo', country: 'JP', defaultCurrency: 'JPY' };
}

export function isExternalTripSchema(obj: unknown): obj is ExternalTripRaw {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const rec = obj as Record<string, unknown>;
  return Boolean((Array.isArray(rec.itinerary) || rec.tripId) && !Array.isArray(rec.days));
}

function isNativeTripLike(obj: unknown): obj is Trip {
  return Boolean(obj && typeof obj === 'object' && Array.isArray((obj as { days?: unknown }).days));
}

export function convertExternalTrip(raw: ExternalTripRaw, fallbackFileName: string = ''): Trip {
  const itineraryRaw = Array.isArray(raw.itinerary) ? raw.itinerary : [];
  const alternativesRaw = Array.isArray(raw.alternatives) ? raw.alternatives : [];
  const expensesRaw = Array.isArray(raw.expenses) ? raw.expenses : [];
  const flightsRaw = Array.isArray(raw.flights) ? raw.flights : [];
  const accommodationsRaw = Array.isArray(raw.accommodations) ? raw.accommodations : [];

  // Normalize & patch coordinates on itinerary items
  const normalizedStops: NormalizedExternalStop[] = itineraryRaw.map((item, idx) => {
    const name = cleanText(item.Activity_Name) || `Stop ${idx + 1}`;
    const activity = cleanText(item.Activity);
    const note = cleanText(item.Note);
    const loc = cleanText(item.Location);
    const combinedNotes = formatNoteToMultilineText(
      [activity, note, loc && !name.includes(loc) ? `📍 ${loc}` : '']
        .filter(Boolean)
        .join('\n'),
    );

    let lat = item.Lat !== '' && item.Lat != null ? Number(item.Lat) : NaN;
    let lng = item.Lng !== '' && item.Lng != null ? Number(item.Lng) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const patched = KNOWN_GEO_PATCH[name];
      if (patched) {
        [lat, lng] = patched;
      }
    }

    return {
      id: item.Itinerary_ID || `ext_st_${idx}_${Date.now()}`,
      dayNumber: Number(item.Day_Number) || 1,
      date: cleanText(item.Date),
      sortOrder: Number(item.Sort_Order) || 0,
      name,
      category: inferStopCategory(name, combinedNotes),
      time: cleanText(item.Time) || '09:00',
      stayMin: 60,
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      estJpy: 0,
      bookingCode: '',
      notes: combinedNotes,
      modeFromPrev: 'rail',
    };
  });

  const meta = inferRegionAndCountry(raw, normalizedStops);
  const title =
    cleanText(raw.tripTitle) ||
    meta.title ||
    fallbackFileName.replace(/\.json$/i, '') ||
    'Imported Trip';

  const isSelfDrive = /自駕|租車|drive|car rental/i.test(
    `${title} ${normalizedStops.map((s) => s.name).join(' ')}`,
  );

  // Determine day range and fill missing intermediate days (e.g. Day 5 in 10-day Kansai)
  const dayNumbers = normalizedStops.map((s) => s.dayNumber);
  const maxDay = dayNumbers.length ? Math.max(...dayNumbers) : 1;
  const allDates = normalizedStops
    .map((s) => s.date)
    .filter(Boolean)
    .sort();
  const startDate = allDates[0] || new Date().toISOString().slice(0, 10);

  const days: TripDay[] = [];
  for (let dNum = 1; dNum <= maxDay; dNum += 1) {
    const dayStops = normalizedStops.filter((s) => s.dayNumber === dNum);
    const allZeroSort = dayStops.every((s) => s.sortOrder === 0);
    dayStops.sort((a, b) => {
      if (!allZeroSort && a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return (a.time || '').localeCompare(b.time || '');
    });
    const cleanedStops = dayStops.map(({ dayNumber: _dn, date: _dt, sortOrder: _so, ...rest }) => rest);
    for (let sIdx = 1; sIdx < cleanedStops.length; sIdx += 1) {
      const prev = cleanedStops[sIdx - 1];
      const curr = cleanedStops[sIdx];
      if (
        typeof prev.lat === 'number' &&
        Number.isFinite(prev.lat) &&
        typeof prev.lng === 'number' &&
        Number.isFinite(prev.lng) &&
        typeof curr.lat === 'number' &&
        Number.isFinite(curr.lat) &&
        typeof curr.lng === 'number' &&
        Number.isFinite(curr.lng)
      ) {
        const km = haversineKm([prev.lat, prev.lng], [curr.lat, curr.lng]);
        if (km < 1.2) {
          curr.modeFromPrev = 'walk';
        } else if (isSelfDrive) {
          curr.modeFromPrev = 'drive';
        } else if (km > 120) {
          curr.modeFromPrev = 'shinkansen';
        } else {
          curr.modeFromPrev = 'rail';
        }
      }
    }
    const dayDate = dayStops.find((s) => s.date)?.date || '';
    const sampleHead = dayStops
      .slice(0, 2)
      .map((s) => s.name)
      .join('・');
    days.push({
      id: `day_${raw.tripId || Date.now()}_${dNum}`,
      date: dayDate,
      title: sampleHead
        ? `Day ${dNum}${dayDate ? ` (${dayDate.slice(5)})` : ''} · ${sampleHead}`
        : `Day ${dNum}${dayDate ? ` (${dayDate.slice(5)})` : ''}`,
      stops: cleanedStops as unknown as Stop[],
    });
  }

  // Wishlist from alternatives
  const wishlist: WishlistItem[] = alternativesRaw.map((alt, idx) => {
    const name = cleanText(alt.Activity_Name) || `Alternative ${idx + 1}`;
    let lat = alt.Lat !== '' && alt.Lat != null ? Number(alt.Lat) : NaN;
    let lng = alt.Lng !== '' && alt.Lng != null ? Number(alt.Lng) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const patched = KNOWN_GEO_PATCH[name];
      if (patched) [lat, lng] = patched;
    }
    const notes = formatNoteToMultilineText(
      [cleanText(alt.Activity), cleanText(alt.Note), cleanText(alt.Location)]
        .filter(Boolean)
        .join('\n'),
    );
    return {
      id: alt.Alt_ID || `ext_wl_${idx}_${Date.now()}`,
      name,
      category: inferStopCategory(name, notes),
      time: cleanText(alt.Time) || '14:00',
      stayMin: 60,
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      estJpy: 0,
      bookingCode: '',
      notes,
    } as unknown as WishlistItem;
  });

  // Extract flights & accommodations from top-level + booking expenses
  const flightsMap = new Map<string, FlightRecord>();
  flightsRaw.forEach((f, idx) => {
    const key = `${cleanText(f.Flight_No)}_${cleanText(f.Flight_Date)}_${cleanText(f.Departure_Time)}`;
    flightsMap.set(key || `fl_${idx}`, {
      id: f.Flight_ID || `fl_${idx}`,
      flightNo: cleanText(f.Flight_No),
      airline: cleanText(f.Airline),
      from: cleanText(f.Departure_Location),
      to: cleanText(f.Arrival_Location),
      date: cleanText(f.Flight_Date),
      depTime: cleanText(f.Departure_Time),
      arrTime: cleanText(f.Arrival_Time || f.Landing_Time),
      returnDate: cleanText(f.Arrival_Date),
      returnDepTime: '',
      returnArrTime: '',
      status: cleanText(f.Status) || 'confirmed',
    });
  });

  const accommodations: AccommodationRecord[] = accommodationsRaw.map((a, idx) => ({
    id: a.Accommodation_ID || `acc_${idx}`,
    name: cleanText(a.Name),
    address: cleanText(a.Address),
    checkIn: cleanText(a.Check_In_Date),
    checkOut: cleanText(a.Check_Out_Date),
    priceHkd: Number(a.Price) || 0,
  }));

  // Map expenses & infer members
  const memberSet = new Set<string>();
  const dateToDayNum = new Map<string, number>();
  days.forEach((d, idx) => {
    if (d.date) dateToDayNum.set(d.date, idx + 1);
  });

  const expenses: ExpenseRecord[] = expensesRaw.map((ex, idx) => {
    const payer = cleanText(ex.Payer) || 'Dicky';
    memberSet.add(payer);
    const splitList = cleanText(ex.Splitters)
      .split(/[,，]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const splitAmong = splitList.length ? splitList : [payer];
    splitAmong.forEach((m) => memberSet.add(m));

    // Extract flight metadata attached to booking expenses
    if (ex.Flight_No) {
      const fKey = `${cleanText(ex.Flight_No)}_${cleanText(ex.Flight_Date)}_${cleanText(ex.Departure_Time)}`;
      if (!flightsMap.has(fKey)) {
        flightsMap.set(fKey, {
          id: `fl_ex_${idx}`,
          flightNo: cleanText(ex.Flight_No),
          airline: cleanText(ex.Airline),
          from: cleanText(ex.Departure_Location),
          to: cleanText(ex.Arrival_Location),
          date: cleanText(ex.Flight_Date),
          depTime: cleanText(ex.Departure_Time),
          arrTime: cleanText(ex.Landing_Time),
          returnDate: cleanText(ex.Arrival_Date),
          returnDepTime: cleanText(ex.Arrival_Time),
          returnArrTime: cleanText(ex.Return_Landing_Time),
          status: cleanText(ex.Flight_Status) || 'confirmed',
        });
      }
    }

    // Extract hotel booking attached to expense if not already listed
    if (ex.Is_Booking && (ex.Accommodation_Name || ex.Check_In_Date)) {
      const accName = cleanText(ex.Accommodation_Name) || cleanText(ex.Sub_Category) || 'Hotel Booking';
      const exists = accommodations.some(
        (a) => a.checkIn === cleanText(ex.Check_In_Date) && a.checkOut === cleanText(ex.Check_Out_Date),
      );
      if (!exists) {
        accommodations.push({
          id: `acc_ex_${idx}`,
          name: accName,
          address: cleanText(ex.Accommodation_Address) || cleanText(ex.Note),
          checkIn: cleanText(ex.Check_In_Date),
          checkOut: cleanText(ex.Check_Out_Date),
          priceHkd: Number(ex.Base_Amount) || 0,
        });
      }
    }

    const exDate = cleanText(ex.Date);
    const dayNum = dateToDayNum.get(exDate) || 1;
    const origAmt = Number(ex.Original_Amount) || 0;
    const baseHkd = Number(ex.Base_Amount);
    const curr = cleanText(ex.Currency) || meta.defaultCurrency || 'JPY';
    const subCat = cleanText(ex.Sub_Category);
    const desc =
      cleanText(ex.Note) ||
      [cleanText(ex.Flight_No), cleanText(ex.Accommodation_Name), subCat, cleanText(ex.Main_Category)]
        .filter(Boolean)
        .join(' · ') ||
      'Expense';

    return {
      id: ex.Expense_ID || `ext_ex_${idx}_${Date.now()}`,
      day: dayNum,
      date: exDate,
      desc,
      amount: origAmt,
      currency: curr,
      baseAmountHkd: Number.isFinite(baseHkd) && baseHkd > 0 ? Number(baseHkd.toFixed(2)) : null,
      category: mapExternalExpenseCategory(ex.Main_Category, subCat),
      subCategory: subCat,
      payer,
      splitAmong,
      paymentMethod: 'card',
      taxFree: false,
      isSettled: Boolean(ex.Is_Settled),
      isBooking: Boolean(ex.Is_Booking),
      createdAt: ex.Created_At || new Date().toISOString(),
    } as unknown as ExpenseRecord;
  });

  const members = memberSet.size ? Array.from(memberSet) : ['Dicky'];
  const totalBaseHkd = expenses.reduce((acc, e) => acc + (Number(e.baseAmountHkd) || 0), 0);
  const suggestedBudget =
    totalBaseHkd > 0 ? Math.ceil((totalBaseHkd * 1.15) / 1000) * 1000 : Math.max(8000, maxDay * 2500);

  const isWinter = startDate.includes('-01-') || startDate.includes('-12-') || startDate.includes('-02-');
  const packing = generateSmartPackingList({
    days: maxDay,
    country: meta.country || 'JP',
    weatherMode: isWinter && meta.region === 'Sapporo' ? 'cold' : 'cool',
    activities: meta.region === 'Sapporo' ? ['cityWalk', 'snow', 'photo'] : ['cityWalk', 'shopping'],
  });

  return {
    id: raw.tripId ? `trip_${raw.tripId}` : `trip_ext_${Date.now()}`,
    title,
    region: meta.region,
    country: meta.country,
    defaultCurrency: meta.defaultCurrency,
    startDate,
    budgetHkd: suggestedBudget,
    members,
    flights: Array.from(flightsMap.values()),
    accommodations,
    days,
    wishlist,
    expenses,
    packing,
    snapshots: [],
  };
}

export function extractTripsFromJsonText(
  rawText: string,
  fileName: string = '',
): ExtractedJsonTripsResult | null {
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (isExternalTripSchema(parsed)) {
      return { mode: 'merge_trips', trips: [convertExternalTrip(parsed, fileName)] };
    }
    if (Array.isArray(parsed)) {
      const converted = parsed
        .map((item): Trip | null =>
          isExternalTripSchema(item) ? convertExternalTrip(item) : isNativeTripLike(item) ? item : null,
        )
        .filter((tr): tr is Trip => tr !== null);
      return converted.length ? { mode: 'merge_trips', trips: converted } : null;
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (obj.data && typeof obj.data === 'object' && Array.isArray((obj.data as { trips?: unknown }).trips)) {
        return {
          mode: 'full_backup',
          data: obj.data as Partial<AppState> & { trips: Trip[] },
        };
      }
      if (Array.isArray(obj.trips)) {
        const converted = obj.trips
          .map((item): Trip | null =>
            isExternalTripSchema(item) ? convertExternalTrip(item) : isNativeTripLike(item) ? item : null,
          )
          .filter((tr): tr is Trip => tr !== null);
        return converted.length ? { mode: 'merge_trips', trips: converted } : null;
      }
      if (isNativeTripLike(parsed)) {
        return { mode: 'merge_trips', trips: [parsed] };
      }
    }
    return null;
  } catch {
    return null;
  }
}
