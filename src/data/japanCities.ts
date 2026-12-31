import type { LangCode } from '../types/travel';

export interface JapanCity {
  id: string;
  lat: number;
  lng: number;
  names: Record<LangCode, string>;
}

export interface PopularJapanPreset {
  name: Record<LangCode, string>;
  category: string;
  lat: number;
  lng: number;
}

export interface ShinkansenCorridor {
  name: string;
  color: string;
  coords: Array<[number, number]>;
}

export interface GlobalCity {
  id: string;
  country: string;
  lat: number;
  lng: number;
  keywords: string[];
  names: Record<LangCode, string>;
}

export interface CustomCityCoords {
  id: 'custom';
  lat: number;
  lng: number;
}

export type MatchedCityCoords = JapanCity | GlobalCity | CustomCityCoords;

export interface MatchCityDayLike {
  stops?: Array<{ lat?: number | string | null; lng?: number | string | null }>;
}

export const JAPAN_CITIES: JapanCity[] = [
  { id: 'tokyo', lat: 35.6812, lng: 139.7671, names: { 'zh-HK': '東京', en: 'Tokyo', ja: '東京', 'zh-CN': '东京', ko: '도쿄' } },
  { id: 'kyoto', lat: 35.0116, lng: 135.7681, names: { 'zh-HK': '京都', en: 'Kyoto', ja: '京都', 'zh-CN': '京都', ko: '교토' } },
  { id: 'osaka', lat: 34.6937, lng: 135.5023, names: { 'zh-HK': '大阪', en: 'Osaka', ja: '大阪', 'zh-CN': '大阪', ko: '오사카' } },
  { id: 'sapporo', lat: 43.0618, lng: 141.3545, names: { 'zh-HK': '札幌・北海道', en: 'Sapporo', ja: '札幌', 'zh-CN': '札幌・北海道', ko: '삿포로' } },
  { id: 'fukuoka', lat: 33.5902, lng: 130.4017, names: { 'zh-HK': '福岡・博多', en: 'Fukuoka', ja: '福岡', 'zh-CN': '福冈・博多', ko: '후쿠오카' } },
  { id: 'nagoya', lat: 35.1815, lng: 136.9066, names: { 'zh-HK': '名古屋', en: 'Nagoya', ja: '名古屋', 'zh-CN': '名古屋', ko: '나고야' } },
  { id: 'okinawa', lat: 26.2124, lng: 127.6809, names: { 'zh-HK': '沖繩・那霸', en: 'Okinawa', ja: '沖縄・那覇', 'zh-CN': '冲绳・那霸', ko: '오키나와' } },
];

export const POPULAR_JAPAN_PRESETS: PopularJapanPreset[] = [
  { name: { 'zh-HK': '東京車站', en: 'Tokyo Station', ja: '東京駅', 'zh-CN': '东京站', ko: '도쿄역' }, category: 'transit', lat: 35.6812, lng: 139.7671 },
  { name: { 'zh-HK': '淺草寺雷門', en: 'Senso-ji Kaminarimon', ja: '浅草寺 雷門', 'zh-CN': '浅草寺雷门', ko: '센소지 가미나리몬' }, category: 'sight', lat: 35.7111, lng: 139.7964 },
  { name: { 'zh-HK': 'SHIBUYA SKY 展望台', en: 'SHIBUYA SKY', ja: '渋谷スカイ', 'zh-CN': 'SHIBUYA SKY 展望台', ko: '시부야 스카이' }, category: 'sight', lat: 35.6585, lng: 139.7022 },
  { name: { 'zh-HK': '東京迪士尼海洋', en: 'Tokyo DisneySea', ja: '東京ディズニーシー', 'zh-CN': '东京迪士尼海洋', ko: '도쿄 디즈니씨' }, category: 'sight', lat: 35.6267, lng: 139.8851 },
  { name: { 'zh-HK': '鎌倉高校前（平交道）', en: 'Kamakura Kokomae Crossing', ja: '鎌倉高校前駅踏切', 'zh-CN': '镰仓高校前平交道', ko: '가마쿠라코코마에 역' }, category: 'sight', lat: 35.3067, lng: 139.5005 },
  { name: { 'zh-HK': '清水寺', en: 'Kiyomizu-dera Temple', ja: '清水寺', 'zh-CN': '清水寺', ko: '기요미즈데라' }, category: 'sight', lat: 34.9949, lng: 135.785 },
  { name: { 'zh-HK': '伏見稻荷大社', en: 'Fushimi Inari Taisha', ja: '伏見稲荷大社', 'zh-CN': '伏见稻荷大社', ko: '후시미 이나리 신사' }, category: 'sight', lat: 34.9671, lng: 135.7727 },
  { name: { 'zh-HK': '嵐山渡月橋', en: 'Arashiyama Togetsukyo', ja: '嵐山 渡月橋', 'zh-CN': '岚山渡月桥', ko: '아라시야마 도게츠교' }, category: 'sight', lat: 35.0129, lng: 135.6777 },
  { name: { 'zh-HK': '道頓堀固力果看板', en: 'Dotonbori Glico Sign', ja: '道頓堀 グリコサイン', 'zh-CN': '道顿堀格力高看板', ko: '도톤보리 글리코 사인' }, category: 'shopping', lat: 34.6687, lng: 135.5013 },
  { name: { 'zh-HK': '日本環球影城 USJ', en: 'Universal Studios Japan', ja: 'ユニバーサル・スタジオ・ジャパン', 'zh-CN': '日本环球影城 USJ', ko: '유니버설 스튜디오 재팬' }, category: 'sight', lat: 34.6654, lng: 135.4323 },
  { name: { 'zh-HK': '成田國際機場 (NRT)', en: 'Narita Airport (NRT)', ja: '成田国際空港', 'zh-CN': '成田国际机场 (NRT)', ko: '나리타 공항 (NRT)' }, category: 'transit', lat: 35.772, lng: 140.3929 },
  { name: { 'zh-HK': '關西國際機場 (KIX)', en: 'Kansai Airport (KIX)', ja: '関西国際空港', 'zh-CN': '关西国际机场 (KIX)', ko: '간사이 공항 (KIX)' }, category: 'transit', lat: 34.432, lng: 135.2304 },
];

export const SHINKANSEN_CORRIDORS: ShinkansenCorridor[] = [
  {
    name: 'Tokaido & Sanyo Shinkansen',
    color: '#0b5cab',
    coords: [
      [35.6812, 139.7671], // Tokyo
      [35.6285, 139.7388], // Shinagawa
      [35.5075, 139.6176], // Shin-Yokohama
      [35.1709, 136.8815], // Nagoya
      [34.9858, 135.7588], // Kyoto
      [34.7335, 135.5003], // Shin-Osaka
      [34.6895, 135.1956], // Shin-Kobe
      [34.6665, 133.918],  // Okayama
      [34.3977, 132.4754], // Hiroshima
      [33.5897, 130.4207], // Hakata
    ],
  },
  {
    name: 'Tohoku & Hokkaido Shinkansen',
    color: '#0d9468',
    coords: [
      [35.6812, 139.7671], // Tokyo
      [35.7138, 139.7773], // Ueno
      [35.9063, 139.624],  // Omiya
      [38.2602, 140.8824], // Sendai
      [39.7016, 141.1364], // Morioka
      [40.8275, 140.6935], // Shin-Aomori
      [41.9046, 140.6484], // Shin-Hakodate-Hokuto
    ],
  },
  {
    name: 'Hokuriku Shinkansen',
    color: '#7c3aed',
    coords: [
      [35.6812, 139.7671], // Tokyo
      [36.3426, 138.6352], // Karuizawa
      [36.6431, 138.1887], // Nagano
      [36.7013, 137.2133], // Toyama
      [36.5781, 136.6482], // Kanazawa
    ],
  },
];

export const GLOBAL_CITIES: GlobalCity[] = [
  { id: 'seoul', country: 'KR', lat: 37.5665, lng: 126.978, keywords: ['seoul', '首爾', '首尔', '서울'], names: { 'zh-HK': '首爾', en: 'Seoul', ja: 'ソウル', 'zh-CN': '首尔', ko: '서울' } },
  { id: 'busan', country: 'KR', lat: 35.1796, lng: 129.0756, keywords: ['busan', '釜山', '부산'], names: { 'zh-HK': '釜山', en: 'Busan', ja: '釜山', 'zh-CN': '釜山', ko: '부산' } },
  { id: 'taipei', country: 'TW', lat: 25.033, lng: 121.5654, keywords: ['taipei', '台北', '臺北', '타이베이'], names: { 'zh-HK': '台北', en: 'Taipei', ja: '台北', 'zh-CN': '台北', ko: '타이베이' } },
  { id: 'chongqing', country: 'CN', lat: 29.563, lng: 106.5516, keywords: ['chongqing', '重慶', '重庆', '충칭'], names: { 'zh-HK': '重慶', en: 'Chongqing', ja: '重慶', 'zh-CN': '重庆', ko: '충칭' } },
  { id: 'shanghai', country: 'CN', lat: 31.2304, lng: 121.4737, keywords: ['shanghai', '上海', '상하이'], names: { 'zh-HK': '上海', en: 'Shanghai', ja: '上海', 'zh-CN': '上海', ko: '상하이' } },
  { id: 'beijing', country: 'CN', lat: 39.9042, lng: 116.4074, keywords: ['beijing', '北京', '베이징'], names: { 'zh-HK': '北京', en: 'Beijing', ja: '北京', 'zh-CN': '北京', ko: '베이징' } },
  { id: 'hongkong', country: 'HK', lat: 22.3193, lng: 114.1694, keywords: ['hong kong', 'hongkong', '香港', '홍콩'], names: { 'zh-HK': '香港', en: 'Hong Kong', ja: '香港', 'zh-CN': '香港', ko: '홍콩' } },
  { id: 'macau', country: 'MO', lat: 22.1987, lng: 113.5439, keywords: ['macau', 'macao', '澳門', '澳门', '마카오'], names: { 'zh-HK': '澳門', en: 'Macau', ja: 'マカオ', 'zh-CN': '澳门', ko: '마카오' } },
  { id: 'bangkok', country: 'TH', lat: 13.7563, lng: 100.5018, keywords: ['bangkok', '曼谷', 'バンコク', '방콕', 'thailand', '泰國'], names: { 'zh-HK': '曼谷', en: 'Bangkok', ja: 'バンコク', 'zh-CN': '曼谷', ko: '방콕' } },
  { id: 'singapore', country: 'SG', lat: 1.3521, lng: 103.8198, keywords: ['singapore', '新加坡', 'シンガポール', '싱가포르'], names: { 'zh-HK': '新加坡', en: 'Singapore', ja: 'シンガポール', 'zh-CN': '新加坡', ko: '싱가포르' } },
  { id: 'kualalumpur', country: 'MY', lat: 3.139, lng: 101.6869, keywords: ['kuala lumpur', '吉隆坡', 'クアラルンプール', '쿠알라룸푸르', 'malaysia'], names: { 'zh-HK': '吉隆坡', en: 'Kuala Lumpur', ja: 'クアラルンプール', 'zh-CN': '吉隆坡', ko: '쿠알라룸푸르' } },
  { id: 'hanoi', country: 'VN', lat: 21.0285, lng: 105.8542, keywords: ['hanoi', '河內', '河内', 'ハノイ', '하노이'], names: { 'zh-HK': '河內', en: 'Hanoi', ja: 'ハノイ', 'zh-CN': '河内', ko: '하노이' } },
  { id: 'hochiminh', country: 'VN', lat: 10.8231, lng: 106.6297, keywords: ['ho chi minh', 'saigon', '胡志明', 'ホーチミン', '호치민'], names: { 'zh-HK': '胡志明市', en: 'Ho Chi Minh City', ja: 'ホーチミン', 'zh-CN': '胡志明市', ko: '호치민' } },
  { id: 'bali', country: 'ID', lat: -8.4095, lng: 115.1889, keywords: ['bali', '峇里', '巴厘', 'バリ', '발리'], names: { 'zh-HK': '峇里島', en: 'Bali', ja: 'バリ島', 'zh-CN': '巴厘岛', ko: '발리' } },
  { id: 'manila', country: 'PH', lat: 14.5995, lng: 120.9842, keywords: ['manila', '馬尼拉', '马尼拉', 'マニラ', '마닐라'], names: { 'zh-HK': '馬尼拉', en: 'Manila', ja: 'マニラ', 'zh-CN': '马尼拉', ko: '마닐라' } },
  { id: 'london', country: 'GB', lat: 51.5072, lng: -0.1276, keywords: ['london', '倫敦', '伦敦', 'ロンドン', '런던'], names: { 'zh-HK': '倫敦', en: 'London', ja: 'ロンドン', 'zh-CN': '伦敦', ko: '런던' } },
  { id: 'paris', country: 'FR', lat: 48.8566, lng: 2.3522, keywords: ['paris', '巴黎', 'パリ', '파리'], names: { 'zh-HK': '巴黎', en: 'Paris', ja: 'パリ', 'zh-CN': '巴黎', ko: '파리' } },
  { id: 'rome', country: 'IT', lat: 41.9028, lng: 12.4964, keywords: ['rome', 'roma', '羅馬', '罗马', 'ローマ', '로마'], names: { 'zh-HK': '羅馬', en: 'Rome', ja: 'ローマ', 'zh-CN': '罗马', ko: '로마' } },
  { id: 'zurich', country: 'CH', lat: 47.3769, lng: 8.5417, keywords: ['zurich', 'zürich', '蘇黎世', '苏黎世', 'チューリッヒ', '취리히', 'switzerland', '瑞士'], names: { 'zh-HK': '蘇黎世', en: 'Zurich', ja: 'チューリッヒ', 'zh-CN': '苏黎世', ko: '취리히' } },
  { id: 'munich', country: 'DE', lat: 48.1351, lng: 11.582, keywords: ['munich', 'münchen', '慕尼黑', 'ミュンヘン', '뮌헨'], names: { 'zh-HK': '慕尼黑', en: 'Munich', ja: 'ミュンヘン', 'zh-CN': '慕尼黑', ko: '뮌헨' } },
  { id: 'barcelona', country: 'ES', lat: 41.3874, lng: 2.1686, keywords: ['barcelona', '巴塞隆拿', '巴塞罗那', 'バルセロナ', '바르셀로나'], names: { 'zh-HK': '巴塞隆拿', en: 'Barcelona', ja: 'バルセロナ', 'zh-CN': '巴塞罗那', ko: '바르셀로나' } },
  { id: 'amsterdam', country: 'NL', lat: 52.3676, lng: 4.9041, keywords: ['amsterdam', '阿姆斯特丹', 'アムステルダム', '암스테르담'], names: { 'zh-HK': '阿姆斯特丹', en: 'Amsterdam', ja: 'アムステルダム', 'zh-CN': '阿姆斯特丹', ko: '암스테르담' } },
  { id: 'athens', country: 'GR', lat: 37.9838, lng: 23.7275, keywords: ['athens', '雅典', 'アテネ', '아테네'], names: { 'zh-HK': '雅典', en: 'Athens', ja: 'アテネ', 'zh-CN': '雅典', ko: '아테네' } },
  { id: 'reykjavik', country: 'IS', lat: 64.1466, lng: -21.9426, keywords: ['reykjavik', '雷克雅維克', '冰島', '冰岛', 'iceland', 'レイキャビク', '레이캬비크'], names: { 'zh-HK': '雷克雅維克', en: 'Reykjavik', ja: 'レイキャビク', 'zh-CN': '雷克雅未克', ko: '레이캬비크' } },
  { id: 'vienna', country: 'AT', lat: 48.2082, lng: 16.3738, keywords: ['vienna', 'wien', '維也納', '维也纳', 'ウィーン', '비엔나'], names: { 'zh-HK': '維也納', en: 'Vienna', ja: 'ウィーン', 'zh-CN': '维也纳', ko: '비엔나' } },
  { id: 'newyork', country: 'US', lat: 40.7128, lng: -74.006, keywords: ['new york', 'nyc', '紐約', '纽约', 'ニューヨーク', '뉴욕'], names: { 'zh-HK': '紐約', en: 'New York', ja: 'ニューヨーク', 'zh-CN': '纽约', ko: '뉴욕' } },
  { id: 'losangeles', country: 'US', lat: 34.0522, lng: -118.2437, keywords: ['los angeles', '洛杉磯', '洛杉矶', 'ロサンゼルス', '로스앤젤레스'], names: { 'zh-HK': '洛杉磯', en: 'Los Angeles', ja: 'ロサンゼルス', 'zh-CN': '洛杉矶', ko: '로스앤젤레스' } },
  { id: 'vancouver', country: 'CA', lat: 49.2827, lng: -123.1207, keywords: ['vancouver', '溫哥華', '温哥华', 'バンクーバー', '밴쿠버'], names: { 'zh-HK': '溫哥華', en: 'Vancouver', ja: 'バンクーバー', 'zh-CN': '温哥华', ko: '밴쿠버' } },
  { id: 'sydney', country: 'AU', lat: -33.8688, lng: 151.2093, keywords: ['sydney', '悉尼', '雪梨', 'シドニー', '시드니'], names: { 'zh-HK': '悉尼', en: 'Sydney', ja: 'シドニー', 'zh-CN': '悉尼', ko: '시드니' } },
  { id: 'auckland', country: 'NZ', lat: -36.8509, lng: 174.7645, keywords: ['auckland', '奧克蘭', '奥克兰', 'オークランド', '오클랜드'], names: { 'zh-HK': '奧克蘭', en: 'Auckland', ja: 'オークランド', 'zh-CN': '奥克兰', ko: '오클랜드' } },
  { id: 'dubai', country: 'AE', lat: 25.2048, lng: 55.2708, keywords: ['dubai', '杜拜', '迪拜', 'ドバイ', '두바이'], names: { 'zh-HK': '杜拜', en: 'Dubai', ja: 'ドバイ', 'zh-CN': '迪拜', ko: '두바이' } },
  { id: 'istanbul', country: 'TR', lat: 41.0082, lng: 28.9784, keywords: ['istanbul', '伊斯坦堡', '伊斯坦布尔', 'イスタンブール', '이스탄불'], names: { 'zh-HK': '伊斯坦堡', en: 'Istanbul', ja: 'イスタンブール', 'zh-CN': '伊斯坦布尔', ko: '이스탄불' } },
];

export function matchCityCoords(
  regionText = '',
  days: MatchCityDayLike[] = [],
): MatchedCityCoords {
  const txt = String(regionText).toLowerCase();
  if (txt.includes('kyoto') || txt.includes('京都')) return JAPAN_CITIES[1];
  if (txt.includes('osaka') || txt.includes('大阪') || txt.includes('kansai') || txt.includes('關西') || txt.includes('关西') || txt.includes('간사이') || txt.includes('神戶') || txt.includes('kobe')) return JAPAN_CITIES[2];
  if (txt.includes('sapporo') || txt.includes('hokkaido') || txt.includes('札幌') || txt.includes('北海道') || txt.includes('삿포로')) return JAPAN_CITIES[3];
  if (txt.includes('fukuoka') || txt.includes('hakata') || txt.includes('福岡') || txt.includes('博多') || txt.includes('후쿠오카')) return JAPAN_CITIES[4];
  if (txt.includes('nagoya') || txt.includes('名古屋') || txt.includes('나고야')) return JAPAN_CITIES[5];
  if (txt.includes('okinawa') || txt.includes('naha') || txt.includes('沖繩') || txt.includes('沖縄') || txt.includes('오키나와')) return JAPAN_CITIES[6];

  for (const city of GLOBAL_CITIES) {
    if (city.keywords.some((kw) => txt.includes(kw))) {
      return city;
    }
  }

  for (const d of days || []) {
    for (const s of d.stops || []) {
      if (Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lng))) {
        return { id: 'custom', lat: Number(s.lat), lng: Number(s.lng) };
      }
    }
  }
  return JAPAN_CITIES[0];
}
