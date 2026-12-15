export const JAPAN_CITIES = [
  { id: 'tokyo', lat: 35.6812, lng: 139.7671, names: { 'zh-HK': '東京', en: 'Tokyo', ja: '東京', 'zh-CN': '东京', ko: '도쿄' } },
  { id: 'kyoto', lat: 35.0116, lng: 135.7681, names: { 'zh-HK': '京都', en: 'Kyoto', ja: '京都', 'zh-CN': '京都', ko: '교토' } },
  { id: 'osaka', lat: 34.6937, lng: 135.5023, names: { 'zh-HK': '大阪', en: 'Osaka', ja: '大阪', 'zh-CN': '大阪', ko: '오사카' } },
  { id: 'sapporo', lat: 43.0618, lng: 141.3545, names: { 'zh-HK': '札幌・北海道', en: 'Sapporo', ja: '札幌', 'zh-CN': '札幌・北海道', ko: '삿포로' } },
  { id: 'fukuoka', lat: 33.5902, lng: 130.4017, names: { 'zh-HK': '福岡・博多', en: 'Fukuoka', ja: '福岡', 'zh-CN': '福冈・博多', ko: '후쿠오카' } },
  { id: 'nagoya', lat: 35.1815, lng: 136.9066, names: { 'zh-HK': '名古屋', en: 'Nagoya', ja: '名古屋', 'zh-CN': '名古屋', ko: '나고야' } },
  { id: 'okinawa', lat: 26.2124, lng: 127.6809, names: { 'zh-HK': '沖繩・那霸', en: 'Okinawa', ja: '沖縄・那覇', 'zh-CN': '冲绳・那霸', ko: '오키나와' } },
];

export const POPULAR_JAPAN_PRESETS = [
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

export const SHINKANSEN_CORRIDORS = [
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

export function matchCityCoords(regionText = '', days = []) {
  const txt = String(regionText).toLowerCase();
  if (txt.includes('kyoto') || txt.includes('京都')) return JAPAN_CITIES[1];
  if (txt.includes('osaka') || txt.includes('大阪') || txt.includes('kansai') || txt.includes('關西') || txt.includes('关西') || txt.includes('간사이') || txt.includes('神戶') || txt.includes('kobe')) return JAPAN_CITIES[2];
  if (txt.includes('sapporo') || txt.includes('hokkaido') || txt.includes('札幌') || txt.includes('北海道') || txt.includes('삿포로')) return JAPAN_CITIES[3];
  if (txt.includes('fukuoka') || txt.includes('hakata') || txt.includes('福岡') || txt.includes('博多') || txt.includes('후쿠오카')) return JAPAN_CITIES[4];
  if (txt.includes('nagoya') || txt.includes('名古屋') || txt.includes('나고야')) return JAPAN_CITIES[5];
  if (txt.includes('okinawa') || txt.includes('naha') || txt.includes('沖繩') || txt.includes('沖縄') || txt.includes('오키나와')) return JAPAN_CITIES[6];
  if (txt.includes('chongqing') || txt.includes('重慶') || txt.includes('重庆')) {
    return { id: 'chongqing', lat: 29.563, lng: 106.5516, names: { 'zh-HK': '重慶', en: 'Chongqing', ja: '重慶', 'zh-CN': '重庆', ko: '충칭' } };
  }
  if (txt.includes('taipei') || txt.includes('台北') || txt.includes('臺北')) {
    return { id: 'taipei', lat: 25.033, lng: 121.5654, names: { 'zh-HK': '台北', en: 'Taipei', ja: '台北', 'zh-CN': '台北', ko: '타이베이' } };
  }
  if (txt.includes('seoul') || txt.includes('首爾') || txt.includes('首尔') || txt.includes('서울')) {
    return { id: 'seoul', lat: 37.5665, lng: 126.978, names: { 'zh-HK': '首爾', en: 'Seoul', ja: 'ソウル', 'zh-CN': '首尔', ko: '서울' } };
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
