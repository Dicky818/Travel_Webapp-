export type LangCode = 'zh-HK' | 'en' | 'ja' | 'zh-CN' | 'ko';

export type LocalizedText = Partial<Record<LangCode, string>> & Record<string, string | undefined>;
export type LocalizableValue = string | LocalizedText | null | undefined;

export type ThemeMode = 'system' | 'light' | 'dark';

export type ActiveTabId =
  | 'itinerary'
  | 'aviation'
  | 'guide'
  | 'gourmet'
  | 'expenses'
  | 'passport'
  | 'packing'
  | 'tools'
  | 'rail'
  | 'summary'
  | 'now';

export type GuideSubTabId = 'emergency' | 'culture';
export type AviationSubTabId = 'flights' | 'airports';
export type MobileViewMode = 'panel' | 'map';

export interface UserInsurance {
  provider: string;
  hotline: string;
  policyNo: string;
  medicalNote: string;
}

export interface UserProfile {
  homePassports: string[];
  homeCountry: string;
  includeHomeInStats: boolean;
  visitedCountriesManual: string[];
  insurance: UserInsurance;
}

export interface StopPlanB {
  name: string;
  category?: string;
  lat?: number;
  lng?: number;
  notes?: string;
}

export interface Stop {
  id: string;
  name: string | LocalizedText;
  category?: string;
  time?: string;
  stayMin?: number;
  lat?: number;
  lng?: number;
  estJpy?: number;
  estCost?: number;
  estCurrency?: string;
  bookingCode?: string;
  notes?: string;
  highlights?: string;
  modeFromPrev?: string;
  openTime?: string;
  closeTime?: string;
  planB?: StopPlanB | null;
  [key: string]: unknown;
}

export interface TripDay {
  id: string;
  name?: string;
  title?: string;
  date?: string;
  stops: Stop[];
  [key: string]: unknown;
}

export interface WishlistItem {
  id: string;
  name: string;
  category?: string;
  lat?: number;
  lng?: number;
  notes?: string;
  [key: string]: unknown;
}

export interface FlightRecord {
  id: string;
  flightNo?: string;
  airline?: string;
  airlineIata?: string;
  callsign?: string;
  date?: string;
  dep?: string;
  depIata?: string;
  depAirport?: string;
  depTime?: string;
  depTerminal?: string;
  depGate?: string;
  arr?: string;
  arrIata?: string;
  arrAirport?: string;
  arrTime?: string;
  arrTerminal?: string;
  arrGate?: string;
  aircraftCode?: string;
  aircraftName?: string;
  seat?: string;
  boardingGroup?: string;
  pnr?: string;
  bookingRef?: string;
  notes?: string;
  boardingPassMediaId?: string;
  boardingPassNote?: string;
  boardingPassUploadedAt?: string;
  [key: string]: unknown;
}

export interface AccommodationRecord {
  id?: string;
  name?: string;
  address?: string;
  checkIn?: string;
  checkOut?: string;
  bookingRef?: string;
  confirmation?: string;
  phone?: string;
  lat?: number;
  lng?: number;
  notes?: string;
  [key: string]: unknown;
}

export interface ExpenseRecord {
  id: string;
  desc: string;
  amount: number;
  currency: string;
  category: string;
  day?: number;
  payer: string;
  splitAmong?: string[];
  splitMode?: 'equal' | 'shares' | 'exact' | string;
  splitShares?: Record<string, number>;
  splitExact?: Record<string, number>;
  paymentMethod?: string;
  taxFree?: boolean;
  customRate?: number | string;
  baseAmountHkd?: number;
  receiptMediaId?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface PackingItem {
  id: string;
  name: string | LocalizedText;
  category: string;
  qty: number;
  bag: 'carry_on' | 'checked' | string;
  weightKg?: number;
  packed: boolean;
  assignee?: string;
  [key: string]: unknown;
}

export interface ImportedTrack {
  id: string;
  name: string;
  color?: string;
  points?: Array<[number, number]>;
  geojson?: GeoJSON.FeatureCollection;
  visible?: boolean;
  source?: string;
  [key: string]: unknown;
}

export interface PhotoFootprint {
  id: string;
  name?: string;
  lat: number;
  lng: number;
  takenAt?: string | null;
  thumbDataUrl?: string | null;
  mediaId?: string | null;
  inferred?: boolean;
  [key: string]: unknown;
}

export type StampShape = 'circle' | 'oval' | 'rect' | 'shield';

export interface StampRecord {
  id: string;
  stopId?: string;
  sourceStopId?: string;
  title: string;
  subtitle?: string;
  city?: string;
  country?: string;
  countryCode?: string;
  date: string;
  shape: StampShape;
  inkColor: string;
  iconId: string;
  tiltDeg: number;
  lat?: number | null;
  lng?: number | null;
  note?: string;
  verifiedGps?: boolean;
  gpsVerified?: boolean;
  verifiedDistanceM?: number | null;
  photoMediaId?: string;
  photoMediaIds?: string[];
  source?: 'manual' | 'stop' | 'gps' | 'photo' | 'import' | string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface TripSnapshotPayload {
  title?: string;
  region?: string;
  startDate?: string;
  budgetHkd?: number;
  members: string[];
  days: TripDay[];
  wishlist: WishlistItem[];
  importedTracks: ImportedTrack[];
  photoFootprints: PhotoFootprint[];
  flights: FlightRecord[];
  stamps: StampRecord[];
  expenses: ExpenseRecord[];
  packing: PackingItem[];
}

export interface TripSnapshot {
  id: string;
  createdAt: string;
  label: string;
  auto: boolean;
  payload: TripSnapshotPayload;
}

export interface Trip {
  id: string;
  title: string;
  region?: string;
  country?: string;
  defaultCurrency?: string;
  startDate?: string;
  endDate?: string;
  budgetHkd?: number;
  members: string[];
  days: TripDay[];
  wishlist?: WishlistItem[];
  flights?: FlightRecord[];
  accommodations?: AccommodationRecord[];
  expenses?: ExpenseRecord[];
  packing?: PackingItem[];
  importedTracks?: ImportedTrack[];
  photoFootprints?: PhotoFootprint[];
  stamps?: StampRecord[];
  snapshots?: TripSnapshot[];
  [key: string]: unknown;
}

export interface GourmetItem {
  id: string;
  city?: string;
  cuisine?: string;
  jpName?: string;
  name: string | LocalizedText;
  area?: string;
  lat?: number;
  lng?: number;
  tabelogScore?: number;
  hyakumeiten?: boolean;
  priceJpy?: number | string;
  hours?: string;
  reservation?: boolean | string;
  mustOrder?: string | LocalizedText;
  tags?: string[];
  tabelogUrl?: string;
  notes?: string;
  custom?: boolean;
  [key: string]: unknown;
}

export interface PackingTemplate {
  id: string;
  name: string;
  items: PackingItem[];
  createdAt?: string;
  [key: string]: unknown;
}

export interface AppState {
  version: number;
  lang: LangCode;
  baseCurrency: string;
  customJpyPerHkd: string;
  theme?: ThemeMode;
  userProfile: UserProfile;
  trips: Trip[];
  activeTripId: string;
  customGourmet: GourmetItem[];
  savedGourmetIds: string[];
  visitedGourmetIds: string[];
  packingTemplates: PackingTemplate[];
  [key: string]: unknown;
}

export interface FxState {
  rates: Record<string, number> | null;
  live: boolean;
  source: string;
  date: string;
}

export interface WeatherDay {
  date: string;
  code: number;
  maxC: number;
  minC: number;
  rainProb: number;
  [key: string]: unknown;
}

export interface WeatherState {
  city?: string;
  lat?: number;
  lng?: number;
  tempC?: number;
  code?: number;
  source?: string;
  fetchedAt?: string;
  days?: WeatherDay[];
  daily?: WeatherDay[];
  [key: string]: unknown;
}

export interface NationwideRailToggles {
  shinkansen: boolean;
  jr: boolean;
  metro: boolean;
  private: boolean;
  other: boolean;
  [key: string]: boolean;
}

export interface AdsbStatus {
  loading: boolean;
  count: number;
  rateLimited: boolean;
  error: string;
}

export interface FocusTarget {
  lat: number;
  lng: number;
  zoom?: number;
  label?: string;
  nonce?: number;
  [key: string]: unknown;
}

export interface CachedRouteEntry {
  key: string;
  coords?: Array<[number, number]>;
  distanceKm?: number;
  durationMin?: number;
  mode?: string;
  source?: string;
  updatedAt?: number;
  [key: string]: unknown;
}

export interface MediaBlobRecord {
  id: string;
  tripId: string;
  kind: string;
  dataUrl: string;
  mimeType: string;
  name: string;
  createdAt: number;
}
