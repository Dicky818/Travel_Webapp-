import { generateSmartPackingList } from '../utils/packingEngine';
import { createTripSnapshot } from '../utils/snapshots';

export const DAY_COLORS = [
  '#0b5cab', // Day 1: Royal Blue
  '#c2410c', // Day 2: Burnt Orange
  '#0d9468', // Day 3: Emerald Green
  '#7c3aed', // Day 4: Violet
  '#db2777', // Day 5: Berry Pink
  '#0284c7', // Day 6: Sky Blue
  '#b45309', // Day 7: Amber
  '#475569', // Day 8+: Slate
];

export function getDayColor(dayIndex = 0) {
  return DAY_COLORS[dayIndex % DAY_COLORS.length];
}

function buildTokyoSnapshots(baseTrip) {
  const v1 = createTripSnapshot(
    {
      ...baseTrip,
      days: baseTrip.days.slice(0, 3),
      expenses: baseTrip.expenses.slice(0, 5),
    },
    'v1 初版：東京市區3日精簡框架',
    false,
  );
  v1.createdAt = '2026-12-01T10:30:00.000Z';

  const v2 = createTripSnapshot(
    {
      ...baseTrip,
      days: baseTrip.days.map((d, idx) =>
        idx === 2
          ? {
              ...d,
              stops: d.stops.slice(0, 2),
            }
          : d,
      ),
    },
    'v2 加入鎌倉海岸＋豐洲美食',
    false,
  );
  v2.createdAt = '2026-12-10T15:45:00.000Z';

  return [v2, v1];
}

export function createSeedTrips() {
  const tokyoPacking = generateSmartPackingList({
    days: 5,
    weatherMode: 'cool',
    minTempC: 9,
    maxTempC: 17,
    rainProbPct: 40,
    activities: ['cityWalk', 'shopping', 'photo'],
    laundry: false,
  });
  // Mark first 5 essential docs as already packed for realistic telemetry
  tokyoPacking.forEach((item, idx) => {
    if (idx < 5) item.packed = true;
    item.assignee = idx % 2 === 0 ? 'Dicky' : 'Mina';
  });

  const tokyoTrip = {
    id: 'trip_tokyo_kamakura_5d',
    title: '東京・鎌倉 5日美食散策精華旅',
    region: 'Tokyo',
    startDate: '2026-12-20',
    budgetHkd: 18000,
    members: ['Dicky', 'Ken', 'Mina'],
    days: [
      {
        id: 'day_tyo_1',
        title: 'Day 1 · 淺草下町・晴空塔・銀座夜景',
        stops: [
          {
            id: 'st_tyo_1',
            name: '成田國際機場 (NRT) → Skyliner',
            category: 'transit',
            time: '10:30',
            stayMin: 45,
            lat: 35.772,
            lng: 140.3929,
            estJpy: 2570,
            bookingCode: 'KS-892104',
            notes: '領取實體/Apple Pay Suica，搭乘京成 Skyliner 41 分鐘直達上野。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_2',
            name: '淺草寺 雷門 & 仲見世通',
            category: 'sight',
            time: '13:00',
            stayMin: 90,
            lat: 35.7111,
            lng: 139.7964,
            estJpy: 1200,
            bookingCode: '',
            notes: '求籤後可步行至壽々喜園品嚐 No.7 最濃抹茶雪糕。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_3',
            name: '東京晴空塔 (Tokyo Skytree)',
            category: 'sight',
            time: '16:30',
            stayMin: 105,
            lat: 35.7101,
            lng: 139.8107,
            estJpy: 3100,
            bookingCode: 'SKY-44820',
            notes: '傍晚 16:45 登塔看日落與富士山剪影，樓下 Solamachi 逛寶可夢中心。',
            modeFromPrev: 'walk',
          },
          {
            id: 'st_tyo_4',
            name: '銀座 篝 本店 (雞白湯拉麵)',
            category: 'food',
            time: '19:30',
            stayMin: 60,
            lat: 35.6716,
            lng: 139.7615,
            estJpy: 1800,
            bookingCode: '',
            notes: '招牌松露雞白湯 SOBA，建議避開 20:00 尖峰。',
            modeFromPrev: 'rail',
          },
        ],
      },
      {
        id: 'day_tyo_2',
        name: 'Day 2',
        title: 'Day 2 · 明治神宮・原宿・SHIBUYA SKY',
        stops: [
          {
            id: 'st_tyo_5',
            name: '明治神宮',
            category: 'sight',
            time: '09:30',
            stayMin: 75,
            lat: 35.6764,
            lng: 139.6993,
            estJpy: 500,
            bookingCode: '',
            notes: '清晨森林步道散步，避開午後人潮。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_6',
            name: 'AFURI 原宿 (柚子鹽拉麵)',
            category: 'food',
            time: '11:30',
            stayMin: 55,
            lat: 35.6711,
            lng: 139.7037,
            estJpy: 1400,
            bookingCode: '',
            notes: '點柚子鹽拉麵淡麗湯底＋炙燒叉燒飯。',
            modeFromPrev: 'walk',
          },
          {
            id: 'st_tyo_7',
            name: '表參道・原宿貓街購物',
            category: 'shopping',
            time: '13:15',
            stayMin: 140,
            lat: 35.6665,
            lng: 139.7076,
            estJpy: 12000,
            bookingCode: '',
            notes: '帶護照備妥免稅（未稅滿 ¥5,000）。',
            modeFromPrev: 'walk',
          },
          {
            id: 'st_tyo_8',
            name: 'SHIBUYA SKY 展望台',
            category: 'sight',
            time: '16:30',
            stayMin: 90,
            lat: 35.6585,
            lng: 139.7022,
            estJpy: 2500,
            bookingCode: 'SSKY-9102',
            notes: '黃金日落時段，隨身帽子/手機以外物品需免費寄物。',
            modeFromPrev: 'walk',
          },
        ],
      },
      {
        id: 'day_tyo_3',
        title: 'Day 3 · 鎌倉江之電一日海岸散策',
        stops: [
          {
            id: 'st_tyo_9',
            name: '鎌倉小町通 & 鶴岡八幡宮',
            category: 'sight',
            time: '10:00',
            stayMin: 110,
            lat: 35.3259,
            lng: 139.5564,
            estJpy: 1800,
            bookingCode: '',
            notes: '新宿乘湘南新宿線直達鎌倉，購江之電一日券 ¥800。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_10',
            name: '鎌倉高校前駅（灌籃高手平交道）',
            category: 'sight',
            time: '13:30',
            stayMin: 45,
            lat: 35.3067,
            lng: 139.5005,
            estJpy: 0,
            bookingCode: '',
            notes: '注意人行道安全，勿站到馬路中央拍攝。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_11',
            name: '江之島弁財天仲見世 & 展望燈塔',
            category: 'sight',
            time: '15:00',
            stayMin: 135,
            lat: 35.2998,
            lng: 139.4801,
            estJpy: 2800,
            bookingCode: '',
            notes: '吃生吻仔魚丼 (生しらす丼) 與現壓章魚仙貝，看夕陽回新宿。',
            modeFromPrev: 'rail',
          },
        ],
      },
      {
        id: 'day_tyo_4',
        title: 'Day 4 · 豐洲海鮮・teamLab・新宿燒肉',
        stops: [
          {
            id: 'st_tyo_12',
            name: '豐洲 壽司大 (海鮮早餐)',
            category: 'food',
            time: '07:30',
            stayMin: 80,
            lat: 35.6448,
            lng: 139.7848,
            estJpy: 5500,
            bookingCode: '',
            notes: '建議清晨 06:30 前先到場登記時段。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_13',
            name: 'teamLab Planets TOKYO',
            category: 'sight',
            time: '10:30',
            stayMin: 110,
            lat: 35.6491,
            lng: 139.7898,
            estJpy: 4200,
            bookingCode: 'TLP-55312',
            notes: '需脫鞋赤腳涉水，穿可捲至膝蓋的短褲或長褲。',
            modeFromPrev: 'walk',
          },
          {
            id: 'st_tyo_14',
            name: '人形町 今半 本店 (壽喜燒晚餐)',
            category: 'food',
            time: '18:30',
            stayMin: 110,
            lat: 35.6869,
            lng: 139.7824,
            estJpy: 11000,
            bookingCode: 'IMH-2204',
            notes: '黑毛和牛壽喜燒專人桌邊服務，已訂 18:30 席位。',
            modeFromPrev: 'rail',
          },
        ],
      },
      {
        id: 'day_tyo_5',
        title: 'Day 5 · 東京車站補貨・銀座採買・返港',
        stops: [
          {
            id: 'st_tyo_15',
            name: '東京車站一番街 & 大丸百貨',
            category: 'shopping',
            time: '10:00',
            stayMin: 130,
            lat: 35.6812,
            lng: 139.7671,
            estJpy: 15000,
            bookingCode: '',
            notes: '採購 NY Perfect Cheese、Tokyo Banana 及動漫角色商品，利用投幣大型寄物櫃。',
            modeFromPrev: 'rail',
          },
          {
            id: 'st_tyo_16',
            name: '日本橋海鮮丼 つじ半',
            category: 'food',
            time: '12:45',
            stayMin: 60,
            lat: 35.6805,
            lng: 139.7722,
            estJpy: 2600,
            bookingCode: '',
            notes: '離東京車站步行 5 分鐘，必試二吃鯛魚高湯茶泡飯。',
            modeFromPrev: 'walk',
          },
          {
            id: 'st_tyo_17',
            name: '東京車站 → N’EX 成田特快返港',
            category: 'transit',
            time: '15:15',
            stayMin: 60,
            lat: 35.6812,
            lng: 139.7671,
            estJpy: 3070,
            bookingCode: 'NEX-7710',
            notes: '提前 2.5 小時抵達成田機場 T2 辦理退稅與行李託運。',
            modeFromPrev: 'walk',
          },
        ],
      },
    ],
    wishlist: [
      {
        id: 'wl_1',
        name: '六本木之丘森大樓展望台',
        category: 'sight',
        time: '19:00',
        stayMin: 75,
        lat: 35.6605,
        lng: 139.7292,
        estJpy: 2000,
        bookingCode: '',
        notes: '若 SHIBUYA SKY 下雨或售罄的完美室內替代夜景。',
      },
      {
        id: 'wl_2',
        name: '新宿 歌舞伎町塔 / 思出橫丁',
        category: 'food',
        time: '21:00',
        stayMin: 90,
        lat: 35.693,
        lng: 139.6997,
        estJpy: 3500,
        bookingCode: '',
        notes: '晚上有空檔可逛昭和風串燒巷弄。',
      },
    ],
    expenses: [
      { id: 'ex_1', day: 1, desc: '新宿格拉斯麗飯店 4晚住宿（預付）', amount: 6400, currency: 'HKD', category: 'hotel', payer: 'Dicky', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2026-12-10T08:00:00Z' },
      { id: 'ex_2', day: 1, desc: '京成 Skyliner 往復車票 x3', amount: 14400, currency: 'JPY', category: 'transport', payer: 'Ken', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2026-12-20T01:40:00Z' },
      { id: 'ex_3', day: 1, desc: '淺草仲見世通小食＆抹茶雪糕', amount: 3400, currency: 'JPY', category: 'food', payer: 'Mina', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'cash', taxFree: false, createdAt: '2026-12-20T05:10:00Z' },
      { id: 'ex_4', day: 1, desc: 'Tokyo Skytree 展望台門票 x3', amount: 9300, currency: 'JPY', category: 'ticket', payer: 'Dicky', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2026-12-20T07:30:00Z' },
      { id: 'ex_5', day: 1, desc: '銀座 篝 雞白湯拉麵晚餐', amount: 5400, currency: 'JPY', category: 'food', payer: 'Ken', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'cash', taxFree: false, createdAt: '2026-12-20T11:00:00Z' },
      { id: 'ex_6', day: 2, desc: 'AFURI 原宿柚子鹽拉麵午餐', amount: 4350, currency: 'JPY', category: 'food', payer: 'Dicky', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'ic', taxFree: false, createdAt: '2026-12-21T03:00:00Z' },
      { id: 'ex_7', day: 2, desc: '松本清藥妝大採購（個人＋代買）', amount: 18500, currency: 'JPY', category: 'shopping', payer: 'Mina', splitAmong: ['Mina'], paymentMethod: 'card', taxFree: true, createdAt: '2026-12-21T05:30:00Z' },
      { id: 'ex_8', day: 2, desc: 'SHIBUYA SKY 日落門票 x3', amount: 7500, currency: 'JPY', category: 'ticket', payer: 'Dicky', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2026-12-21T07:20:00Z' },
      { id: 'ex_9', day: 3, desc: '江之電一日券＋鎌倉吻仔魚午餐', amount: 8800, currency: 'JPY', category: 'food', payer: 'Ken', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'cash', taxFree: false, createdAt: '2026-12-22T04:15:00Z' },
      { id: 'ex_10', day: 4, desc: '豐洲 壽司大 Omakase 早餐', amount: 16500, currency: 'JPY', category: 'food', payer: 'Mina', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'cash', taxFree: false, createdAt: '2026-12-23T00:10:00Z' },
      { id: 'ex_11', day: 4, desc: '人形町今半 黑毛和牛壽喜燒慶功宴', amount: 33000, currency: 'JPY', category: 'food', payer: 'Dicky', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2026-12-23T10:20:00Z' },
      { id: 'ex_12', day: 1, desc: '日本 15GB eSIM 上網卡 x3', amount: 240, currency: 'HKD', category: 'misc', payer: 'Ken', splitAmong: ['Dicky', 'Ken', 'Mina'], paymentMethod: 'epay', taxFree: false, createdAt: '2026-12-12T09:00:00Z' },
    ],
    packing: tokyoPacking,
    snapshots: [],
  };
  tokyoTrip.snapshots = buildTokyoSnapshots(tokyoTrip);

  const kansaiPacking = generateSmartPackingList({
    days: 4,
    weatherMode: 'cool',
    minTempC: 10,
    maxTempC: 18,
    rainProbPct: 25,
    activities: ['cityWalk', 'shopping', 'onsen'],
    laundry: false,
  });

  const kansaiTrip = {
    id: 'trip_kansai_4d',
    title: '京都・大阪 4日古都與美食巡禮',
    region: 'Kyoto',
    startDate: '2027-01-15',
    budgetHkd: 14000,
    members: ['Dicky', 'Mina'],
    days: [
      {
        id: 'day_ksa_1',
        title: 'Day 1 · KIX → 京都伏見稻荷・鴨川散步',
        stops: [
          { id: 'st_ksa_1', name: '關西國際機場 (KIX) → HARUKA 特急', category: 'transit', time: '11:00', stayMin: 75, lat: 34.432, lng: 135.2304, estJpy: 2200, bookingCode: 'ICOCA-01', notes: '搭關空特急 HARUKA 75 分鐘直達京都站。', modeFromPrev: 'rail' },
          { id: 'st_ksa_2', name: '伏見稻荷大社（千本鳥居）', category: 'sight', time: '14:30', stayMin: 100, lat: 34.9671, lng: 135.7727, estJpy: 0, bookingCode: '', notes: '行至四辻觀景台折返最省力。', modeFromPrev: 'rail' },
          { id: 'st_ksa_3', name: '京之燒肉處 弘 先斗町店', category: 'food', time: '18:30', stayMin: 100, lat: 35.0063, lng: 135.7711, estJpy: 12000, bookingCode: 'HIRO-881', notes: '鴨川旁京都人氣和牛燒肉。', modeFromPrev: 'rail' },
        ],
      },
      {
        id: 'day_ksa_2',
        title: 'Day 2 · 清水寺・祇園・宇治抹茶半日',
        stops: [
          { id: 'st_ksa_4', name: '清水寺 & 二年坂・三年坂', category: 'sight', time: '08:30', stayMin: 120, lat: 34.9949, lng: 135.785, estJpy: 500, bookingCode: '', notes: '早上 9 點前抵達拍石階空景。', modeFromPrev: 'bus' },
          { id: 'st_ksa_5', name: '中村藤吉本店 (宇治抹茶甜點)', category: 'food', time: '13:30', stayMin: 80, lat: 34.8901, lng: 135.8012, estJpy: 3200, bookingCode: '', notes: 'JR 奈良線直達宇治駅，必點生茶果凍。', modeFromPrev: 'rail' },
        ],
      },
      {
        id: 'day_ksa_3',
        title: 'Day 3 · 嵐山渡月橋 → 移動至大阪難波',
        stops: [
          { id: 'st_ksa_6', name: '嵐山渡月橋 & 竹林小徑', category: 'sight', time: '09:30', stayMin: 120, lat: 35.0129, lng: 135.6777, estJpy: 800, bookingCode: '', notes: '可搭配 % Arabica 咖啡與嵐山よしむら蕎麥麵。', modeFromPrev: 'rail' },
          { id: 'st_ksa_7', name: '道頓堀固力果看板 & 心齋橋夜逛', category: 'shopping', time: '17:30', stayMin: 150, lat: 34.6687, lng: 135.5013, estJpy: 8000, bookingCode: '', notes: '品嚐美津の大阪燒與わなか章魚燒。', modeFromPrev: 'rail' },
        ],
      },
      {
        id: 'day_ksa_4',
        title: 'Day 4 · 大阪黑門市場 → 臨空城 Outlets → 返程',
        stops: [
          { id: 'st_ksa_8', name: '黒門市場海鮮早午餐', category: 'food', time: '09:30', stayMin: 90, lat: 34.6652, lng: 135.5067, estJpy: 4500, bookingCode: '', notes: '現烤大扇貝、海膽與關東煮。', modeFromPrev: 'walk' },
          { id: 'st_ksa_9', name: '難波南海電鐵 → 關西空港返港', category: 'transit', time: '14:00', stayMin: 60, lat: 34.6634, lng: 135.5014, estJpy: 1450, bookingCode: 'RAPIT-33', notes: '乘南海 Rapi:t 鐵人列車 38 分鐘直達 KIX。', modeFromPrev: 'rail' },
        ],
      },
    ],
    wishlist: [],
    expenses: [
      { id: 'ex_k1', day: 1, desc: '京都四條烏丸精品酒店 2晚', amount: 2600, currency: 'HKD', category: 'hotel', payer: 'Dicky', splitAmong: ['Dicky', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2026-12-12T10:00:00Z' },
      { id: 'ex_k2', day: 1, desc: 'HARUKA 關西機場快線車票 x2', amount: 4400, currency: 'JPY', category: 'transport', payer: 'Mina', splitAmong: ['Dicky', 'Mina'], paymentMethod: 'card', taxFree: false, createdAt: '2027-01-15T02:00:00Z' },
    ],
    packing: kansaiPacking,
    snapshots: [],
  };

  return [tokyoTrip, kansaiTrip];
}
