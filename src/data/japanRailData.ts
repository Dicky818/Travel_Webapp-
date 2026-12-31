import type { LangCode } from '../types/travel';
import { haversineKm } from '../utils/geo';

export type RailCategoryId = 'shinkansen' | 'jr' | 'metro' | 'private' | 'other';

export interface RailCategory {
  id: RailCategoryId;
  color: string;
}

export type RailPassId =
  | 'none'
  | 'jr_all'
  | 'jr_kansai_wide'
  | 'jr_hokkaido'
  | 'jr_tokyo_wide'
  | 'jr_kyushu'
  | 'kansai_railway';

export type RailPassCoverage = 'covered' | 'supplement' | 'not_covered' | 'none';

export interface JapanRailPass {
  id: RailPassId;
  priceJpy: number;
  days: number;
  name: Record<LangCode, string>;
}

export interface RailTrackLeg {
  lineName: string;
  full?: boolean;
  operatorPattern?: string;
  from?: [number, number];
  to?: [number, number];
}

export interface RailStationStop {
  name: string;
  lat: number;
  lng: number;
}

export interface CuratedExpressTrain {
  id: string;
  category: RailCategoryId;
  operator: string;
  color: string;
  name: Record<LangCode, string>;
  route: string;
  duration: string;
  frequency: Record<LangCode, string>;
  fareJpy: number;
  reservationNote: Record<LangCode, string>;
  passRules: Record<string, RailPassCoverage | undefined>;
  bookUrl: string;
  bookLabel: string;
  searchKw: string;
  realTrackLegs: RailTrackLeg[];
  stops: RailStationStop[];
}

export interface RailLineLike {
  passRules?: Record<string, RailPassCoverage | undefined>;
  o?: string;
  operator?: string;
  catGroup?: string;
  c?: string;
  category?: string;
  n?: string;
  bb?: number[];
}

export interface PopularRailPair {
  label: string;
  from: RailStationStop;
  to: RailStationStop;
}

export type RailJourneyMode = 'shinkansen' | 'limited_express' | 'local';

export interface RailJourneyOption {
  mode: RailJourneyMode;
  mins: number;
  jpy: number;
  hkd: number;
}

export interface RailJourneyEstimate {
  straightKm: number;
  railKm: number;
  options: RailJourneyOption[];
  links: {
    yahoo: string;
    navitime: string;
    googleMaps: string;
  };
}

export const RAIL_CATEGORIES: RailCategory[] = [
  { id: 'shinkansen', color: '#0066cc' },
  { id: 'jr', color: '#15803d' },
  { id: 'metro', color: '#0284c7' },
  { id: 'private', color: '#ea580c' },
  { id: 'other', color: '#7c3aed' },
];

export const JAPAN_RAIL_PASSES: JapanRailPass[] = [
  {
    id: 'none',
    priceJpy: 0,
    days: 0,
    name: {
      'zh-HK': '不使用周遊券',
      en: 'No Rail Pass',
      ja: 'パスなし',
      'zh-CN': '不使用周游券',
      ko: '패스 미사용',
    },
  },
  {
    id: 'jr_all',
    priceJpy: 50000,
    days: 7,
    name: {
      'zh-HK': '全日本 JR Pass (7日 ¥50,000)',
      en: 'Japan Rail Pass (7D ¥50,000)',
      ja: 'ジャパン・レール・パス (7日)',
      'zh-CN': '全日本 JR Pass (7日 ¥50,000)',
      ko: '전국 JR 패스 (7일 ¥50,000)',
    },
  },
  {
    id: 'jr_kansai_wide',
    priceJpy: 12000,
    days: 5,
    name: {
      'zh-HK': 'JR 關西廣域周遊券 (5日 ¥12,000)',
      en: 'JR Kansai Wide Pass (5D ¥12,000)',
      ja: 'JR関西ワイドエリアパス (5日)',
      'zh-CN': 'JR 关西广域周游券 (5日 ¥12,000)',
      ko: 'JR 간사이 와이드 패스 (5일)',
    },
  },
  {
    id: 'jr_hokkaido',
    priceJpy: 22000,
    days: 5,
    name: {
      'zh-HK': 'JR 北海道鐵路周遊券 (5日 ¥22,000)',
      en: 'JR Hokkaido Rail Pass (5D ¥22,000)',
      ja: '北海道レールパス (5日)',
      'zh-CN': 'JR 北海道铁路周游券 (5日 ¥22,000)',
      ko: 'JR 홋카이도 레일 패스 (5일)',
    },
  },
  {
    id: 'jr_tokyo_wide',
    priceJpy: 15000,
    days: 3,
    name: {
      'zh-HK': 'JR 東京廣域周遊券 (3日 ¥15,000)',
      en: 'JR Tokyo Wide Pass (3D ¥15,000)',
      ja: 'JR東京広域パス (3日)',
      'zh-CN': 'JR 东京广域周游券 (3日 ¥15,000)',
      ko: 'JR 도쿄 와이드 패스 (3일)',
    },
  },
  {
    id: 'jr_kyushu',
    priceJpy: 22000,
    days: 3,
    name: {
      'zh-HK': 'JR 九州鐵路周遊券 (3日 ¥22,000)',
      en: 'JR Kyushu Rail Pass (3D ¥22,000)',
      ja: 'JR九州レールパス (3日)',
      'zh-CN': 'JR 九州铁路周游券 (3日 ¥22,000)',
      ko: 'JR 규슈 레일 패스 (3일)',
    },
  },
  {
    id: 'kansai_railway',
    priceJpy: 5600,
    days: 2,
    name: {
      'zh-HK': '關西鐵路卡 Kansai Railway Pass (2日 ¥5,600)',
      en: 'Kansai Railway Pass (2D ¥5,600)',
      ja: 'KANSAI RAILWAY PASS (2日)',
      'zh-CN': '关西铁路卡 Kansai Railway Pass (2日)',
      ko: '간사이 레일웨이 패스 (2일)',
    },
  },
];

export const CURATED_EXPRESS_TRAINS: CuratedExpressTrain[] = [
  // SHINKANSEN
  {
    id: 'exp_tokaido_shk',
    category: 'shinkansen',
    operator: 'JR東海',
    color: '#0066cc',
    name: { 'zh-HK': '東海道新幹線（のぞみ・ひかり・こだま）', en: 'Tokaido Shinkansen (Nozomi / Hikari)', ja: '東海道新幹線', 'zh-CN': '东海道新干线（希望/光号）', ko: '도카이도 신칸센 (노조미/히카리)' },
    route: '東京 ↔ 品川 ↔ 新橫濱 ↔ 名古屋 ↔ 京都 ↔ 新大阪',
    duration: '2h 15m – 2h 50m',
    frequency: { 'zh-HK': '約每 5–10 分鐘一班', en: 'Every 5–10 min', ja: '約5〜10分間隔', 'zh-CN': '约每 5–10 分钟一班', ko: '약 5–10분 간격' },
    fareJpy: 14170,
    reservationNote: { 'zh-HK': '特大行李(三邊>160cm)須預約最後排席', en: 'Oversized luggage (>160cm) requires seat booking', ja: '特大荷物スペース付き座席要予約', 'zh-CN': '特大行李(>160cm)需预约末排席', ko: '특대 수하물(>160cm) 사전 예약 필수' },
    passRules: { jr_all: 'supplement', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://smart-ex.jp/en/index.php',
    bookLabel: 'SmartEX',
    searchKw: '東京 新大阪 東海道新幹線',
    realTrackLegs: [{ lineName: '東海道新幹線', full: true }],
    stops: [
      { name: '東京', lat: 35.6812, lng: 139.7671 },
      { name: '品川', lat: 35.6285, lng: 139.7388 },
      { name: '新横浜', lat: 35.5075, lng: 139.6176 },
      { name: '静岡', lat: 34.9717, lng: 138.3889 },
      { name: '浜松', lat: 34.7038, lng: 137.7347 },
      { name: '名古屋', lat: 35.1709, lng: 136.8815 },
      { name: '京都', lat: 34.9858, lng: 135.7588 },
      { name: '新大阪', lat: 34.7335, lng: 135.5003 },
    ],
  },
  {
    id: 'exp_sanyo_shk',
    category: 'shinkansen',
    operator: 'JR西日本',
    color: '#0284c7',
    name: { 'zh-HK': '山陽新幹線（みずほ・さくら・のぞみ）', en: 'Sanyo Shinkansen (Sakura / Nozomi)', ja: '山陽新幹線', 'zh-CN': '山阳新干线（樱花/希望号）', ko: '산요 신칸센 (사쿠라/노조미)' },
    route: '新大阪 ↔ 新神戶 ↔ 姬路 ↔ 岡山 ↔ 廣島 ↔ 小倉 ↔ 博多',
    duration: '1h 25m (廣島) / 2h 30m (博多)',
    frequency: { 'zh-HK': '約每 10–15 分鐘一班', en: 'Every 10–15 min', ja: '約10〜15分間隔', 'zh-CN': '约每 10–15 分钟一班', ko: '약 10–15분 간격' },
    fareJpy: 15600,
    reservationNote: { 'zh-HK': '關西廣域券可搭新大阪↔岡山全車種', en: 'Kansai Wide covers Shin-Osaka ↔ Okayama', ja: '関西ワイドは新大阪〜岡山で全列車可', 'zh-CN': '关西广域券可搭新大阪↔冈山全车种', ko: '간사이 와이드: 신오사카↔오카야마 가능' },
    passRules: { jr_all: 'supplement', jr_kansai_wide: 'covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.westjr.co.jp/global/tc/ticket/overview/',
    bookLabel: 'JR-WEST',
    searchKw: '新大阪 岡山 広島 小倉 博多 山陽新幹線',
    realTrackLegs: [{ lineName: '山陽新幹線', full: true }],
    stops: [
      { name: '新大阪', lat: 34.7335, lng: 135.5003 },
      { name: '新神戸', lat: 34.7066, lng: 135.1956 },
      { name: '姫路', lat: 34.8271, lng: 134.6907 },
      { name: '岡山', lat: 34.6665, lng: 133.918 },
      { name: '福山', lat: 34.4892, lng: 133.3614 },
      { name: '広島', lat: 34.3977, lng: 132.4754 },
      { name: '小倉', lat: 33.8867, lng: 130.8825 },
      { name: '博多', lat: 33.5897, lng: 130.4207 },
    ],
  },
  {
    id: 'exp_tohoku_hokkaido_shk',
    category: 'shinkansen',
    operator: 'JR東日本・JR北海道',
    color: '#16a34a',
    name: { 'zh-HK': '東北・北海道新幹線（はやぶさ 隼號）', en: 'Tohoku & Hokkaido Shinkansen (Hayabusa)', ja: '東北・北海道新幹線（はやぶさ）', 'zh-CN': '东北・北海道新干线（隼号）', ko: '도호쿠·홋카이도 신칸센 (하야부사)' },
    route: '東京 ↔ 上野 ↔ 大宮 ↔ 仙台 ↔ 盛岡 ↔ 新青森 ↔ 新函館北斗',
    duration: '1h 32m (仙台) / 4h 02m (函館)',
    frequency: { 'zh-HK': '約每 30–60 分鐘一班', en: 'Every 30–60 min', ja: '約30〜60分間隔', 'zh-CN': '约每 30–60 分钟一班', ko: '약 30–60분 간격' },
    fareJpy: 23430,
    reservationNote: { 'zh-HK': 'はやぶさ全車指定席，JR Pass 直接免費劃位', en: 'Hayabusa is all-reserved; free seat booking w/ JR Pass', ja: 'はやぶさは全車指定席', 'zh-CN': '隼号全车指定席，JR Pass 免费划位', ko: '하야부사 전석 지정석 (JR 패스 무료 예약)' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.eki-net.com/en/jreast-train-reservation/Top/Index',
    bookLabel: 'JR-EAST eki-net',
    searchKw: '東京 上野 大宮 仙台 盛岡 新青森 新函館北斗 東北新幹線 北海道新幹線',
    realTrackLegs: [
      { lineName: '東北新幹線', full: true },
      { lineName: '北海道新幹線', full: true },
    ],
    stops: [
      { name: '東京', lat: 35.6812, lng: 139.7671 },
      { name: '上野', lat: 35.7138, lng: 139.7773 },
      { name: '大宮', lat: 35.9063, lng: 139.624 },
      { name: '福島', lat: 37.754, lng: 140.459 },
      { name: '仙台', lat: 38.2602, lng: 140.8824 },
      { name: '盛岡', lat: 39.7016, lng: 141.1364 },
      { name: '八戸', lat: 40.5091, lng: 141.4314 },
      { name: '新青森', lat: 40.8275, lng: 140.6935 },
      { name: '新函館北斗', lat: 41.9046, lng: 140.6484 },
    ],
  },
  {
    id: 'exp_hokuriku_shk',
    category: 'shinkansen',
    operator: 'JR東日本・JR西日本',
    color: '#7c3aed',
    name: { 'zh-HK': '北陸新幹線（かがやき・はくたか）', en: 'Hokuriku Shinkansen (Kagayaki / Hakutaka)', ja: '北陸新幹線', 'zh-CN': '北陆新干线（光辉/白鹰号）', ko: '호쿠리쿠 신칸센 (카가야키)' },
    route: '東京 ↔ 上野 ↔ 大宮 ↔ 高崎 ↔ 輕井澤 ↔ 長野 ↔ 上越妙高 ↔ 富山 ↔ 金澤 ↔ 小松 ↔ 福井 ↔ 敦賀',
    duration: '1h 05m (輕井澤) / 2h 30m (金澤) / 3h 08m (敦賀)',
    frequency: { 'zh-HK': '約每 30 分鐘一班', en: 'Every 30 min', ja: '約30分間隔', 'zh-CN': '约每 30 分钟一班', ko: '약 30분 간격' },
    fareJpy: 16360,
    reservationNote: { 'zh-HK': '完整東京↔敦賀全線；東京廣域券可搭至輕井澤・佐久平，かがやき全指定席', en: 'Full Tokyo ↔ Tsuruga route; Tokyo Wide covers up to Karuizawa/Sakudaira', ja: '東京〜敦賀全線開通・東京広域パスは佐久平まで有効', 'zh-CN': '完整东京↔敦贺全线；东京广域券可搭至轻井泽', ko: '도쿄↔츠루가 전 노선 · 도쿄 와이드 가루이자와까지 포함' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.eki-net.com/en/jreast-train-reservation/Top/Index',
    bookLabel: 'JR-EAST eki-net',
    searchKw: '東京 上野 大宮 高崎 軽井沢 長野 上越妙高 富山 金沢 小松 加賀温泉 福井 敦賀 北陸新幹線',
    realTrackLegs: [{ lineName: '北陸新幹線', full: true }],
    stops: [
      { name: '東京', lat: 35.6812, lng: 139.7671 },
      { name: '上野', lat: 35.7138, lng: 139.7773 },
      { name: '大宮', lat: 35.9063, lng: 139.624 },
      { name: '高崎', lat: 36.3224, lng: 139.0127 },
      { name: '軽井沢', lat: 36.3426, lng: 138.6352 },
      { name: '長野', lat: 36.6431, lng: 138.1887 },
      { name: '上越妙高', lat: 37.0812, lng: 138.2484 },
      { name: '富山', lat: 36.7013, lng: 137.2133 },
      { name: '金沢', lat: 36.5781, lng: 136.6482 },
      { name: '小松', lat: 36.4017, lng: 136.4533 },
      { name: '加賀温泉', lat: 36.3204, lng: 136.351 },
      { name: '福井', lat: 36.0613, lng: 136.2233 },
      { name: '敦賀', lat: 35.6448, lng: 136.0764 },
    ],
  },
  {
    id: 'exp_kyushu_shk',
    category: 'shinkansen',
    operator: 'JR九州',
    color: '#dc2626',
    name: { 'zh-HK': '九州新幹線（みずほ・さくら・つばめ）', en: 'Kyushu Shinkansen (Sakura / Tsubame)', ja: '九州新幹線', 'zh-CN': '九州新干线（樱花/燕子号）', ko: '규슈 신칸센 (사쿠라/츠바메)' },
    route: '博多 ↔ 久留米 ↔ 熊本 ↔ 川內 ↔ 鹿兒島中央',
    duration: '33m (熊本) / 1h 17m (鹿兒島)',
    frequency: { 'zh-HK': '約每 20–30 分鐘一班', en: 'Every 20–30 min', ja: '約20〜30分間隔', 'zh-CN': '约每 20–30 分钟一班', ko: '약 20–30분 간격' },
    fareJpy: 10640,
    reservationNote: { 'zh-HK': 'JR 九州全九州 Pass 涵蓋全線さくら・つばめ', en: 'Covered by JR Kyushu All-Kyushu Pass', ja: '全九州レールパスで利用可', 'zh-CN': 'JR 九州 Pass 涵盖樱花与燕子号', ko: 'JR 규슈 패스 이용 가능' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.jrkyushu.co.jp/chinese/',
    bookLabel: 'JR九州',
    searchKw: '博多 久留米 熊本 川内 鹿児島中央 九州新幹線',
    realTrackLegs: [{ lineName: '九州新幹線', full: true }],
    stops: [
      { name: '博多', lat: 33.5897, lng: 130.4207 },
      { name: '久留米', lat: 33.3199, lng: 130.5015 },
      { name: '熊本', lat: 32.7902, lng: 130.6889 },
      { name: '川内', lat: 31.8135, lng: 130.3125 },
      { name: '鹿児島中央', lat: 31.5838, lng: 130.5414 },
    ],
  },

  // LIMITED EXPRESS (JR + PRIVATE)
  {
    id: 'exp_haruka',
    category: 'jr',
    operator: 'JR西日本',
    color: '#0284c7',
    name: { 'zh-HK': '關空特急 HARUKA（はるか）', en: 'Kansai Airport Express HARUKA', ja: '関空特急 はるか', 'zh-CN': '关空特急 HARUKA', ko: '간사이 공항 특급 하루카' },
    route: '關西機場 (KIX) ↔ 天王寺 ↔ 大阪 ↔ 新大阪 ↔ 京都',
    duration: '35m (天王寺) / 47m (大阪) / 75m (京都)',
    frequency: { 'zh-HK': '每 30 分鐘一班（全日定點）', en: 'Every 30 min all day', ja: '毎時2本（30分間隔）', 'zh-CN': '每 30 分钟一班', ko: '매 30분 간격 운행' },
    fareJpy: 2200,
    reservationNote: { 'zh-HK': '外國旅客優惠單程票約 ¥2,200 (京都)；JR關西廣域券直搭', en: 'Tourist discount ticket ~¥2,200 to Kyoto; covered by JR Kansai Wide', ja: '訪日外国人割引あり・関西ワイドパス対応', 'zh-CN': '外国旅客优惠票约 ¥2,200（京都）', ko: '외국인 할인 티켓 ¥2,200 / 간사이 와이드 포함' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.westjr.co.jp/global/tc/ticket/pass/one_way/haruka/',
    bookLabel: 'JR-WEST HARUKA',
    searchKw: '関西空港 天王寺 大阪 新大阪 京都 はるか HARUKA',
    realTrackLegs: [
      { lineName: '関西空港線', full: true },
      { lineName: '阪和線', from: [34.4106, 135.3304], to: [34.6475, 135.5137] },
      { lineName: '大阪環状線', from: [34.6475, 135.5137], to: [34.7025, 135.4959] },
      { lineName: '東海道本線', operatorPattern: '西日本', from: [34.7025, 135.4959], to: [34.9858, 135.7588] },
    ],
    stops: [
      { name: '関西空港', lat: 34.4342, lng: 135.244 },
      { name: '天王寺', lat: 34.6475, lng: 135.5137 },
      { name: '大阪', lat: 34.7025, lng: 135.4959 },
      { name: '新大阪', lat: 34.7335, lng: 135.5003 },
      { name: '京都', lat: 34.9858, lng: 135.7588 },
    ],
  },
  {
    id: 'exp_nex',
    category: 'jr',
    operator: 'JR東日本',
    color: '#dc2626',
    name: { 'zh-HK': "成田特快 N'EX（成田エクスプレス）", en: "Narita Express (N'EX)", ja: '成田エクスプレス (N’EX)', 'zh-CN': "成田特快 N'EX", ko: "나리타 익스프레스 (N'EX)" },
    route: '成田機場 T1/T2 ↔ 東京 ↔ 品川 ↔ 澀谷 ↔ 新宿 / 橫濱',
    duration: '53m (東京) / 1h 20m (新宿)',
    frequency: { 'zh-HK': '約每 30 分鐘一班', en: 'Every 30 min', ja: '約30分間隔', 'zh-CN': '约每 30 分钟一班', ko: '약 30분 간격' },
    fareJpy: 3070,
    reservationNote: { 'zh-HK': '全車指定席；外國人往復票 ¥5,000（14日內有效）', en: 'All-reserved; Foreign Visitor Round Trip ¥5,000 (14 days)', ja: '全車指定席・訪日往復きっぷ¥5,000', 'zh-CN': '全车指定席；外国人往返票 ¥5,000', ko: '전석 지정석 · 외국인 왕복 티켓 ¥5,000' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.jreast.co.jp/multi/zh-CHT/pass/nex.html',
    bookLabel: 'JR-EAST N’EX',
    searchKw: '成田空港 東京 品川 渋谷 新宿 横浜 成田エクスプレス NEX',
    realTrackLegs: [
      { lineName: '成田線', operatorPattern: '東日本', from: [35.7647, 140.3863], to: [35.7097, 140.2259] },
      { lineName: '総武本線', from: [35.7097, 140.2259], to: [35.6812, 139.7671] },
      { lineName: '山手線', operatorPattern: '東日本', from: [35.6812, 139.7671], to: [35.6285, 139.7388] },
      { lineName: '山手線', operatorPattern: '東日本', from: [35.6285, 139.7388], to: [35.6896, 139.7006] },
    ],
    stops: [
      { name: '成田空港', lat: 35.7647, lng: 140.3863 },
      { name: '千葉', lat: 35.6131, lng: 140.1135 },
      { name: '東京', lat: 35.6812, lng: 139.7671 },
      { name: '品川', lat: 35.6285, lng: 139.7388 },
      { name: '渋谷', lat: 35.658, lng: 139.7016 },
      { name: '新宿', lat: 35.6896, lng: 139.7006 },
    ],
  },
  {
    id: 'exp_skyliner',
    category: 'private',
    operator: '京成電鉄',
    color: '#005aaa',
    name: { 'zh-HK': '京成 Skyliner（成田機場最速直達上野）', en: 'Keisei Skyliner (Narita ↔ Ueno)', ja: '京成スカイライナー', 'zh-CN': '京成 Skyliner（成田直达上野）', ko: '게이세이 스카이라이너' },
    route: '成田機場 T1/T2 ↔ 機場第2大樓 ↔ 日暮里（轉山手線）↔ 京成上野',
    duration: '36m (日暮里) / 41m (上野)',
    frequency: { 'zh-HK': '每 20 分鐘一班（160km/h 在來線最速）', en: 'Every 20 min (160 km/h fastest)', ja: '約20分間隔（最高160km/h）', 'zh-CN': '每 20 分钟一班', ko: '약 20분 간격 (최고 160km/h)' },
    fareJpy: 2580,
    reservationNote: { 'zh-HK': '私鐵非 JR Pass 範圍；全車指定席，可線上購票掃 QR 換券', en: 'Private rail (not JR Pass); all-reserved w/ QR ticket pickup', ja: '全席指定・JRパス対象外', 'zh-CN': '私铁不含于 JR Pass；全车指定席', ko: '사철(JR패스 제외) · 전석 지정석' },
    passRules: { jr_all: 'not_covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.keisei.co.jp/keisei/tetudou/skyliner/tc/',
    bookLabel: 'Keisei Skyliner',
    searchKw: '成田空港 日暮里 上野 スカイライナー Skyliner 京成',
    realTrackLegs: [
      { lineName: '京成成田空港線', full: true },
      { lineName: '京成本線', from: [35.751, 139.8668], to: [35.7118, 139.7736] },
    ],
    stops: [
      { name: '成田空港', lat: 35.7647, lng: 140.3863 },
      { name: '空港第2ビル', lat: 35.773, lng: 140.3879 },
      { name: '日暮里', lat: 35.7278, lng: 139.771 },
      { name: '京成上野', lat: 35.7118, lng: 139.7736 },
    ],
  },
  {
    id: 'exp_rapit',
    category: 'private',
    operator: '南海電鉄',
    color: '#1d4ed8',
    name: { 'zh-HK': '南海電鐵特急 Rapi:t（ラピート 鐵人號）', en: 'Nankai Airport Express Rapi:t', ja: '南海特急 ラピート', 'zh-CN': '南海电铁特急 Rapi:t', ko: '난카이 공항 특급 라피트' },
    route: '關西機場 (KIX) ↔ 泉佐野 ↔ 天下茶屋 ↔ 新今宮 ↔ 難波',
    duration: '34m – 38m (難波)',
    frequency: { 'zh-HK': '約每 30 分鐘一班', en: 'Every 30 min', ja: '約30分間隔', 'zh-CN': '约每 30 分钟一班', ko: '약 30분 간격' },
    fareJpy: 1490,
    reservationNote: { 'zh-HK': '關西鐵路卡搭乘須另補特急券 ¥520；網購特價常約 ¥1,350', en: 'Kansai Railway Pass requires ¥520 Express supplement', ja: '全席指定・特急券¥520別途必要', 'zh-CN': '持关西铁路卡需补特急券 ¥520', ko: '간사이 레일웨이 패스 시 특급권 ¥520 추가' },
    passRules: { jr_all: 'not_covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'supplement' },
    bookUrl: 'https://www.howto-osaka.com/tc/access-train/',
    bookLabel: 'Nankai Rapi:t',
    searchKw: '関西空港 泉佐野 天下茶屋 難波 なんば ラピート Rapit 南海',
    realTrackLegs: [
      { lineName: '関西空港線', from: [34.4342, 135.244], to: [34.4101, 135.3177] },
      { lineName: '南海本線', from: [34.4101, 135.3177], to: [34.6634, 135.5014] },
    ],
    stops: [
      { name: '関西空港', lat: 34.4342, lng: 135.244 },
      { name: '泉佐野', lat: 34.4101, lng: 135.3177 },
      { name: '天下茶屋', lat: 34.6368, lng: 135.4979 },
      { name: '新今宮', lat: 34.6502, lng: 135.5008 },
      { name: '南海なんば', lat: 34.6634, lng: 135.5014 },
    ],
  },
  {
    id: 'exp_hokuto',
    category: 'jr',
    operator: 'JR北海道',
    color: '#0d9468',
    name: { 'zh-HK': 'JR北海道 特急北斗（札幌 ↔ 登別・洞爺・函館）', en: 'Limited Express Hokuto (Sapporo ↔ Hakodate)', ja: '特急 北斗', 'zh-CN': 'JR北海道 特急北斗号', ko: 'JR 홋카이도 특급 호쿠토' },
    route: '札幌 ↔ 新札幌 ↔ 南千歲（轉新千歲機場）↔ 登別 ↔ 洞爺 ↔ 新函館北斗 ↔ 函館',
    duration: '1h 12m (登別) / 3h 45m (函館)',
    frequency: { 'zh-HK': '每日往返 11 班（約每 1–1.5 小時）', en: '11 round trips/day (~1–1.5h)', ja: '1日11往復（約1〜1.5時間間隔）', 'zh-CN': '每日往返 11 班', ko: '1일 11왕복 (약 1~1.5시간 간격)' },
    fareJpy: 9440,
    reservationNote: { 'zh-HK': '全車指定席；JR 北海道鐵路周遊券可免費劃位', en: 'All-reserved; free seat reservation w/ JR Hokkaido Pass', ja: '全車指定席・北海道レールパス対応', 'zh-CN': '全车指定席；JR 北海道周游券免费划位', ko: '전석 지정석 · JR 홋카이도 패스 무료 예약' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.jrhokkaido.co.jp/global/chinese/',
    bookLabel: 'JR北海道',
    searchKw: '札幌 新札幌 南千歳 登別 洞爺 新函館北斗 函館 特急北斗 Hokuto',
    realTrackLegs: [
      { lineName: '千歳線', from: [43.0687, 141.3508], to: [42.6716, 141.6939] },
      { lineName: '室蘭本線', from: [42.6716, 141.6939], to: [42.5127, 140.3752] },
      { lineName: '函館本線', from: [42.5127, 140.3752], to: [41.7737, 140.7264] },
    ],
    stops: [
      { name: '札幌', lat: 43.0687, lng: 141.3508 },
      { name: '新札幌', lat: 43.0387, lng: 141.4725 },
      { name: '南千歳', lat: 42.8087, lng: 141.6754 },
      { name: '登別', lat: 42.4517, lng: 141.1743 },
      { name: '洞爺', lat: 42.5484, lng: 140.7647 },
      { name: '新函館北斗', lat: 41.9046, lng: 140.6484 },
      { name: '函館', lat: 41.7737, lng: 140.7264 },
    ],
  },
  {
    id: 'exp_fuji_excursion',
    category: 'jr',
    operator: 'JR東日本・富士急行',
    color: '#0369a1',
    name: { 'zh-HK': '特急 富士回遊（新宿直達河口湖）', en: 'Limited Express Fuji Excursion (Shinjuku ↔ Kawaguchiko)', ja: '特急 富士回遊', 'zh-CN': '特急 富士回游（新宿直达河口湖）', ko: '특급 후지 회유 (신주쿠↔가와구치코)' },
    route: '新宿 ↔ 立川 ↔ 八王子 ↔ 大月 ↔ 下吉田 ↔ 富士山 ↔ 河口湖',
    duration: '1h 53m (河口湖直達)',
    frequency: { 'zh-HK': '每日往返 4 班（極熱門須提早預約）', en: '4 round trips/day (book early)', ja: '1日4往復（全車指定席）', 'zh-CN': '每日往返 4 班（需提前预约）', ko: '1일 4왕복 (조기 매진 주의)' },
    fareJpy: 4130,
    reservationNote: { 'zh-HK': 'JR 東京廣域券全線涵蓋（含富士急段）；全國 JR Pass 須補大月↔河口湖私鐵費', en: 'JR Tokyo Wide covers full route; All-Japan JR Pass pays Fujikyu segment', ja: '東京広域パス全線対応／全国JRパスは富士急区間別途', 'zh-CN': '东京广域券全线免费；全国 JR Pass 需补富士急段', ko: '도쿄 와이드 전 구간 포함 / 전국 JR 패스 후지큐 구간 별도' },
    passRules: { jr_all: 'supplement', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.eki-net.com/en/jreast-train-reservation/Top/Index',
    bookLabel: 'JR-EAST eki-net',
    searchKw: '新宿 立川 八王子 大月 下吉田 富士山 河口湖 富士回遊 Fuji Excursion',
    realTrackLegs: [
      { lineName: '中央本線', operatorPattern: '東日本', from: [35.6896, 139.7006], to: [35.6133, 138.943] },
      { lineName: '富士急行線', operatorPattern: '富士山麓', full: true },
      { lineName: '富士急行線', operatorPattern: '富士急行', full: true },
    ],
    stops: [
      { name: '新宿', lat: 35.6896, lng: 139.7006 },
      { name: '立川', lat: 35.698, lng: 139.4137 },
      { name: '八王子', lat: 35.6556, lng: 139.3389 },
      { name: '大月', lat: 35.6133, lng: 138.943 },
      { name: '下吉田', lat: 35.4985, lng: 138.8032 },
      { name: '富士山', lat: 35.4835, lng: 138.7959 },
      { name: '河口湖', lat: 35.4982, lng: 138.7687 },
    ],
  },
  {
    id: 'exp_thunderbird',
    category: 'jr',
    operator: 'JR西日本',
    color: '#0b5cab',
    name: { 'zh-HK': '特急 雷鳥號 Thunderbird（大阪・京都 ↔ 敦賀轉北陸）', en: 'Limited Express Thunderbird (Osaka/Kyoto ↔ Tsuruga)', ja: '特急 サンダーバード', 'zh-CN': '特急 雷鸟号 Thunderbird', ko: '특급 선더버드 (오사카·교토↔츠루가)' },
    route: '大阪 ↔ 新大阪 ↔ 京都 ↔ 敦賀（無縫轉乘北陸新幹線往金澤）',
    duration: '55m (京都↔敦賀) / 1h 22m (大阪↔敦賀)',
    frequency: { 'zh-HK': '約每 30 分鐘一班', en: 'Every 30 min', ja: '約30分間隔', 'zh-CN': '约每 30 分钟一班', ko: '약 30분 간격' },
    fareJpy: 4160,
    reservationNote: { 'zh-HK': '全車指定席；JR 關西廣域券可免費搭至敦賀', en: 'All-reserved; covered up to Tsuruga by JR Kansai Wide Pass', ja: '全車指定席・関西ワイドパス対応', 'zh-CN': '全车指定席；关西广域券免费搭至敦贺', ko: '전석 지정석 · 간사이 와이드 패스 포함' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.westjr.co.jp/global/tc/ticket/overview/',
    bookLabel: 'JR-WEST',
    searchKw: '大阪 新大阪 京都 敦賀 サンダーバード Thunderbird 雷鳥',
    realTrackLegs: [
      { lineName: '東海道本線', operatorPattern: '西日本', from: [34.7025, 135.4959], to: [34.9924, 135.8168] },
      { lineName: '湖西線', full: true },
      { lineName: '北陸本線', operatorPattern: '西日本', from: [35.5425, 136.1539], to: [35.6448, 136.0764] },
    ],
    stops: [
      { name: '大阪', lat: 34.7025, lng: 135.4959 },
      { name: '新大阪', lat: 34.7335, lng: 135.5003 },
      { name: '京都', lat: 34.9858, lng: 135.7588 },
      { name: '敦賀', lat: 35.6448, lng: 136.0764 },
    ],
  },
  {
    id: 'exp_yufuin',
    category: 'jr',
    operator: 'JR九州',
    color: '#15803d',
    name: { 'zh-HK': '觀光特急 由布院之森（ゆふいんの森）', en: 'Yufuin no Mori Scenic Express', ja: '特急 ゆふいんの森', 'zh-CN': '观光特急 由布院之森', ko: '관광특급 유후인노모리' },
    route: '博多 ↔ 久留米 ↔ 日田 ↔ 由布院 ↔ 大分 ↔ 別府',
    duration: '2h 15m (由布院)',
    frequency: { 'zh-HK': '每日往返 3 班（人氣觀光列車須早搶）', en: '3 round trips/day (reserve early)', ja: '1日3往復（全車指定席）', 'zh-CN': '每日往返 3 班（需提前预约）', ko: '1일 3왕복 (조기 예약 필수)' },
    fareJpy: 5690,
    reservationNote: { 'zh-HK': '全車指定席；JR 九州 Pass 線上預約劃位需少額手續費', en: 'All-reserved; covered by JR Kyushu Pass', ja: '全車指定席・JR九州パス対応', 'zh-CN': '全车指定席；JR 九州 Pass 适用', ko: '전석 지정석 · JR 규슈 패스 이용 가능' },
    passRules: { jr_all: 'covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.jrkyushu.co.jp/chinese/train/yufuin_no_mori.html',
    bookLabel: 'JR九州',
    searchKw: '博多 久留米 日田 由布院 大分 別府 ゆふいんの森 由布院之森',
    realTrackLegs: [
      { lineName: '鹿児島本線', from: [33.5897, 130.4207], to: [33.3199, 130.5015] },
      { lineName: '久大本線', full: true },
      { lineName: '日豊本線', from: [33.2329, 131.6066], to: [33.2794, 131.5003] },
    ],
    stops: [
      { name: '博多', lat: 33.5897, lng: 130.4207 },
      { name: '久留米', lat: 33.3199, lng: 130.5015 },
      { name: '日田', lat: 33.3168, lng: 130.9383 },
      { name: '由布院', lat: 33.2625, lng: 131.3551 },
      { name: '大分', lat: 33.2329, lng: 131.6066 },
      { name: '別府', lat: 33.2794, lng: 131.5003 },
    ],
  },
  {
    id: 'exp_romancecar',
    category: 'private',
    operator: '小田急電鉄',
    color: '#ea580c',
    name: { 'zh-HK': '小田急 浪漫特快 Romancecar（新宿 ↔ 箱根湯本）', en: 'Odakyu Romancecar (Shinjuku ↔ Hakone-Yumoto)', ja: '小田急ロマンスカー', 'zh-CN': '小田急 浪漫特快（新宿↔箱根）', ko: '오다큐 로망스카 (신주쿠↔하코네)' },
    route: '新宿 ↔ 町田 ↔ 小田原 ↔ 箱根湯本',
    duration: '1h 15m – 1h 25m',
    frequency: { 'zh-HK': '約每 30 分鐘一班', en: 'Every 30 min', ja: '約30分間隔', 'zh-CN': '约每 30 分钟一班', ko: '약 30분 간격' },
    fareJpy: 2470,
    reservationNote: { 'zh-HK': '私鐵非 JR Pass 範圍；搭配箱根周遊券僅需補特急券 ¥1,200', en: 'Private rail; ¥1,200 express supplement w/ Hakone Freepass', ja: '箱根フリーパス併用時は特急券のみ', 'zh-CN': '搭配箱根周游券只需补特急券 ¥1,200', ko: '하코네 프리패스 보유 시 특급권만 추가' },
    passRules: { jr_all: 'not_covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'not_covered' },
    bookUrl: 'https://www.web-odakyu.com/e-romancecar/',
    bookLabel: 'e-Romancecar',
    searchKw: '新宿 町田 小田原 箱根湯本 ロマンスカー Romancecar 小田急',
    realTrackLegs: [
      { lineName: '小田急小田原線', full: true },
      { lineName: '箱根登山線', from: [35.2562, 139.1556], to: [35.2334, 139.1038] },
    ],
    stops: [
      { name: '新宿', lat: 35.6896, lng: 139.7006 },
      { name: '町田', lat: 35.5425, lng: 139.4461 },
      { name: '小田原', lat: 35.2562, lng: 139.1556 },
      { name: '箱根湯本', lat: 35.2334, lng: 139.1038 },
    ],
  },
  {
    id: 'exp_hinotori',
    category: 'private',
    operator: '近畿日本鉄道',
    color: '#b91c1c',
    name: { 'zh-HK': '近鐵特急 火之鳥 Hinotori（大阪難波 ↔ 名古屋）', en: 'Kintetsu Limited Express Hinotori (Osaka ↔ Nagoya)', ja: '近鉄特急 ひのとり', 'zh-CN': '近铁特急 火之鸟（大阪难波↔名古屋）', ko: '긴테츠 특급 히노토리 (오사카↔나고야)' },
    route: '大阪難波 ↔ 大阪上本町 ↔ 鶴橋 ↔ 津 ↔ 近鐵名古屋',
    duration: '2h 05m',
    frequency: { 'zh-HK': '每小時整點發車（1 小時一班）', en: 'Hourly on the hour', ja: '毎時00分発（1時間間隔）', 'zh-CN': '每小时整点发车', ko: '매시 정각 출발 (1시간 간격)' },
    fareJpy: 4990,
    reservationNote: { 'zh-HK': '高性價比豪華座椅（比新幹線省約 ¥1,700）；近鐵周遊券加補特急券可搭', en: 'Luxury seating cheaper than Shinkansen; supplement w/ Kintetsu Pass', ja: '全席指定・プレミアムシート人気', 'zh-CN': '豪华座椅性价比高；近铁周游券需补特急券', ko: '전석 지정 · 신칸센 대비 가성비 우수' },
    passRules: { jr_all: 'not_covered', jr_kansai_wide: 'not_covered', jr_hokkaido: 'not_covered', jr_tokyo_wide: 'not_covered', jr_kyushu: 'not_covered', kansai_railway: 'supplement' },
    bookUrl: 'https://www.ticket.kintetsu.co.jp/vs/en/e-ticket/',
    bookLabel: 'Kintetsu',
    searchKw: '大阪難波 大阪上本町 鶴橋 津 名古屋 ひのとり Hinotori 近鉄',
    realTrackLegs: [
      { lineName: '大阪線', operatorPattern: '近畿日本', from: [34.6656, 135.521], to: [34.6352, 136.4777] },
      { lineName: '名古屋線', operatorPattern: '近畿日本', from: [34.6352, 136.4777], to: [35.1699, 136.8835] },
      { lineName: '近鉄名古屋線', operatorPattern: '近畿日本', full: true },
    ],
    stops: [
      { name: '大阪難波', lat: 34.6669, lng: 135.4998 },
      { name: '大阪上本町', lat: 34.6656, lng: 135.521 },
      { name: '鶴橋', lat: 34.6651, lng: 135.5303 },
      { name: '津', lat: 34.734, lng: 136.5103 },
      { name: '近鉄名古屋', lat: 35.1699, lng: 136.8835 },
    ],
  },
];

export function evaluatePassForRailLine(
  passId: string | null | undefined,
  line: RailLineLike | null | undefined,
): RailPassCoverage {
  if (!passId || passId === 'none' || !line) return 'none';
  const explicitRule = line.passRules?.[passId];
  if (explicitRule) {
    return explicitRule;
  }
  const op = String(line.o || line.operator || '');
  const cat = line.catGroup || line.c || line.category || '';
  const name = String(line.n || '');
  const bb = Array.isArray(line.bb) && line.bb.length >= 4 ? line.bb : null;
  const midLat = bb ? (bb[0] + bb[2]) / 2 : null;
  const midLng = bb ? (bb[1] + bb[3]) / 2 : null;

  const isJr =
    cat === 'shinkansen' ||
    cat === 'jr' ||
    /JR|旅客鉄道|東日本|西日本|東海旅客|北海道旅客|九州旅客|四国旅客/.test(op);

  if (passId === 'jr_all') {
    if (!isJr) return 'not_covered';
    if (cat === 'shinkansen' && /東海道新幹線|山陽新幹線/.test(name)) return 'supplement';
    return 'covered';
  }

  if (passId === 'jr_kansai_wide') {
    if (!isJr) return 'not_covered';
    if (
      /西日本/.test(op) ||
      (midLat && midLng !== null && midLat >= 33.4 && midLat <= 35.8 && midLng >= 133.7 && midLng <= 136.4)
    ) {
      if (cat === 'shinkansen' && /東海道新幹線/.test(name)) return 'not_covered';
      return 'covered';
    }
    return 'not_covered';
  }

  if (passId === 'jr_hokkaido') {
    if (!isJr) return 'not_covered';
    if (/北海道/.test(op) || (midLat && midLat >= 41.4)) {
      if (cat === 'shinkansen') return 'not_covered';
      return 'covered';
    }
    return 'not_covered';
  }

  if (passId === 'jr_tokyo_wide') {
    if (!isJr) return 'not_covered';
    if (
      /東日本/.test(op) ||
      (midLat && midLng !== null && midLat >= 34.9 && midLat <= 37.1 && midLng >= 138.3 && midLng <= 140.9)
    ) {
      return 'covered';
    }
    return 'not_covered';
  }

  if (passId === 'jr_kyushu') {
    if (!isJr) return 'not_covered';
    if (/九州/.test(op) || (midLat && midLng !== null && midLat <= 34.0 && midLng <= 132.0)) {
      return 'covered';
    }
    return 'not_covered';
  }

  if (passId === 'kansai_railway') {
    if (isJr) return 'not_covered';
    if (
      /阪急|京阪|阪神|南海|近畿日本|大阪メトロ|大阪市|京都市|神戸市|山陽電気|能勢|北大阪|泉北|嵐電|京福|叡山/.test(op + ' ' + name) ||
      ((cat === 'private' || cat === 'metro') &&
        midLat &&
        midLng !== null &&
        midLat >= 34.2 &&
        midLat <= 35.2 &&
        midLng >= 134.8 &&
        midLng <= 136.1)
    ) {
      return 'covered';
    }
    return 'not_covered';
  }

  return 'none';
}

export const POPULAR_RAIL_PAIRS: PopularRailPair[] = [
  { label: '東京 ↔ 京都', from: { name: '東京', lat: 35.6812, lng: 139.7671 }, to: { name: '京都', lat: 34.9858, lng: 135.7588 } },
  { label: '關西機場 ↔ 京都', from: { name: '関西空港', lat: 34.4342, lng: 135.244 }, to: { name: '京都', lat: 34.9858, lng: 135.7588 } },
  { label: '新千歲機場 ↔ 札幌', from: { name: '新千歳空港', lat: 42.7875, lng: 141.6813 }, to: { name: '札幌', lat: 43.0687, lng: 141.3508 } },
  { label: '新宿 ↔ 箱根湯本', from: { name: '新宿', lat: 35.6896, lng: 139.7006 }, to: { name: '箱根湯本', lat: 35.2334, lng: 139.1038 } },
  { label: '大阪 ↔ 福岡博多', from: { name: '新大阪', lat: 34.7335, lng: 135.5003 }, to: { name: '博多', lat: 33.5897, lng: 130.4207 } },
];

export function estimateRailJourney(
  fromSt: RailStationStop | null | undefined,
  toSt: RailStationStop | null | undefined,
  jpyPerHkd = 19.65,
): RailJourneyEstimate | null {
  if (!fromSt || !toSt) return null;
  const straightKm = haversineKm([fromSt.lat, fromSt.lng], [toSt.lat, toSt.lng]);
  const railKm = Number((straightKm * 1.18).toFixed(1));

  const options: RailJourneyOption[] = [];
  if (railKm >= 70) {
    const mins = Math.max(25, Math.round(12 + (railKm / 215) * 60));
    const jpy = Math.round((2800 + railKm * 23.5) / 100) * 100;
    options.push({ mode: 'shinkansen', mins, jpy, hkd: jpy / jpyPerHkd });
  }
  if (railKm >= 18) {
    const mins = Math.max(18, Math.round(8 + (railKm / 82) * 60));
    const jpy = Math.round((900 + railKm * 21) / 100) * 100;
    options.push({ mode: 'limited_express', mins, jpy, hkd: jpy / jpyPerHkd });
  }
  const localMins = Math.max(5, Math.round(5 + (railKm / 42) * 60));
  const localJpy = Math.max(160, Math.round((150 + railKm * 16.5) / 10) * 10);
  options.push({ mode: 'local', mins: localMins, jpy: localJpy, hkd: localJpy / jpyPerHkd });

  const fName = encodeURIComponent(fromSt.name.replace(/駅$/, ''));
  const tName = encodeURIComponent(toSt.name.replace(/駅$/, ''));

  return {
    straightKm: Number(straightKm.toFixed(1)),
    railKm,
    options,
    links: {
      yahoo: `https://transit.yahoo.co.jp/search/result?from=${fName}&to=${tName}`,
      navitime: `https://www.navitime.co.jp/transfer/searchlist?orvStationName=${fName}&dnvStationName=${tName}`,
      googleMaps: `https://www.google.com/maps/dir/?api=1&origin=${fromSt.lat},${fromSt.lng}&destination=${toSt.lat},${toSt.lng}&travelmode=transit`,
    },
  };
}
