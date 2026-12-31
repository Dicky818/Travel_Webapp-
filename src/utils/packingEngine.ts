import type { LocalizedText, PackingItem } from '../types/travel';

export type PackingCategory = 'docs' | 'clothes' | 'tech' | 'toiletries' | 'gear';

export type PackingActivity =
  | 'cityWalk'
  | 'shopping'
  | 'onsen'
  | 'snow'
  | 'hiking'
  | 'photo'
  | 'family';

export type PackingWeatherMode = 'cold' | 'cool' | 'hot' | string;

export type PackingBagType = 'carry_on' | 'checked';

export interface SmartPackingOptions {
  days?: number;
  country?: string;
  weatherMode?: PackingWeatherMode;
  minTempC?: number;
  maxTempC?: number;
  rainProbPct?: number;
  activities?: readonly string[];
  laundry?: boolean;
}

export const PACKING_CATEGORIES: readonly PackingCategory[] = [
  'docs',
  'clothes',
  'tech',
  'toiletries',
  'gear',
];

export const PACKING_ACTIVITIES: readonly PackingActivity[] = [
  'cityWalk',
  'shopping',
  'onsen',
  'snow',
  'hiking',
  'photo',
  'family',
];

function mkItem(
  id: string,
  names: LocalizedText,
  category: PackingCategory,
  qty: number,
  bag: PackingBagType,
  weightKg: number,
): PackingItem {
  return {
    id,
    name: names,
    category,
    qty,
    bag,
    weightKg,
    packed: false,
    assignee: '',
  };
}

export function generateSmartPackingList({
  days = 5,
  country = 'JP',
  weatherMode = 'cool',
  minTempC = 11,
  maxTempC = 19,
  rainProbPct = 35,
  activities = ['cityWalk', 'shopping'],
  laundry = false,
}: SmartPackingOptions = {}): PackingItem[] {
  const d = Math.max(1, Math.min(30, Number(days) || 5));
  const clothesDays = laundry ? Math.min(d, Math.ceil(d / 2) + 1) : d;
  const actSet = new Set(activities || []);
  const isJapan = String(country || 'JP').toUpperCase() === 'JP';

  const isCold = weatherMode === 'cold' || minTempC <= 8;
  const isHot = weatherMode === 'hot' || maxTempC >= 25;
  const isRainy = Number(rainProbPct) >= 35;

  const docsAndMoneyItems: PackingItem[] = isJapan
    ? [
        mkItem('pk_passport', { 'zh-HK': '護照（效期6個月以上）', en: 'Passport (6m+ validity)', ja: 'パスポート', 'zh-CN': '护照（有效期6个月以上）', ko: '여권 (유효기간 6개월+)' }, 'docs', 1, 'carry_on', 0.1),
        mkItem('pk_vjw', { 'zh-HK': 'Visit Japan Web 入境 QR 截圖', en: 'Visit Japan Web QR Screenshot', ja: 'Visit Japan Web QRコード', 'zh-CN': 'Visit Japan Web 入境码截图', ko: 'Visit Japan Web QR 스크린샷' }, 'docs', 1, 'carry_on', 0),
        mkItem('pk_ic', { 'zh-HK': 'Suica / ICOCA / 交通卡', en: 'Suica / ICOCA / Apple Pay IC', ja: 'Suica・ICOCAカード', 'zh-CN': 'Suica / ICOCA 交通卡', ko: '스이카 / 이코카 교통카드' }, 'docs', 1, 'carry_on', 0.02),
        mkItem('pk_cash', { 'zh-HK': '日圓現金＋免海外費信用卡', en: 'JPY Cash & No-FX Credit Cards', ja: '日本円現金・クレジットカード', 'zh-CN': '日元现金＋信用卡', ko: '엔화 현금 & 해외결제 카드' }, 'docs', 1, 'carry_on', 0.1),
        mkItem('pk_esim', { 'zh-HK': '日本 eSIM / 漫遊 / Wi-Fi 蛋', en: 'Japan eSIM / Pocket Wi-Fi', ja: '日本用 eSIM・Wi-Fiルーター', 'zh-CN': '日本 eSIM / 随身 Wi-Fi', ko: '일본 eSIM / 포켓 와이파이' }, 'docs', 1, 'carry_on', 0.15),
        mkItem('pk_coin', { 'zh-HK': '日本硬幣收納小銀包', en: 'JPY Coin Pouch', ja: '小銭入れ', 'zh-CN': '日元硬币零钱包', ko: '일본 동전 지갑' }, 'docs', 1, 'carry_on', 0.05),
      ]
    : [
        mkItem('pk_passport', { 'zh-HK': '護照（效期6個月以上）', en: 'Passport (6m+ validity)', ja: 'パスポート（残存6ヶ月以上）', 'zh-CN': '护照（有效期6个月以上）', ko: '여권 (유효기간 6개월+)' }, 'docs', 1, 'carry_on', 0.1),
        mkItem('pk_visa', { 'zh-HK': '簽證 / 電子旅行授權 (ETA / e-Arrival)', en: 'Visa / ETA / Digital Arrival Card', ja: 'ビザ・電子渡航認証（ETA等）', 'zh-CN': '签证 / 电子旅行授权 (ETA)', ko: '비자 / 전자여행허가 (ETA)' }, 'docs', 1, 'carry_on', 0),
        mkItem('pk_insurance', { 'zh-HK': '旅遊保險保單與 24H 緊急求助電話', en: 'Travel Insurance Policy & 24/7 Hotline', ja: '海外旅行保険証・緊急連絡先', 'zh-CN': '旅游保险单与 24H 紧急求助电话', ko: '여행자 보험 증서 & 24시간 긴급연락처' }, 'docs', 1, 'carry_on', 0),
        mkItem('pk_transit_card', { 'zh-HK': '當地交通卡 / 感應式信用卡 (Apple Pay)', en: 'Local Transit Card / Contactless Card', ja: '現地交通ICカード・タッチ決済カード', 'zh-CN': '当地交通卡 / 感应式银行卡', ko: '현지 교통카드 / 컨택리스 카드' }, 'docs', 1, 'carry_on', 0.02),
        mkItem('pk_cash_global', { 'zh-HK': '當地貨幣現金＋免海外手續費信用卡', en: 'Local Cash & No-FX Credit Cards', ja: '現地通貨現金・クレジットカード', 'zh-CN': '当地货币现金＋免外币费信用卡', ko: '현지 현금 & 해외수수료 면제 카드' }, 'docs', 1, 'carry_on', 0.1),
        mkItem('pk_esim_global', { 'zh-HK': '旅遊 eSIM / 國際數據漫遊卡', en: 'Travel eSIM / International Roaming', ja: '海外用 eSIM・ローミング設定', 'zh-CN': '旅游 eSIM / 国际漫游流量卡', ko: '해외 eSIM / 로밍 유심' }, 'docs', 1, 'carry_on', 0.05),
      ];

  const items: PackingItem[] = [
    ...docsAndMoneyItems,

    // Clothes
    mkItem('pk_tops', { 'zh-HK': isHot ? '透氣短袖上衣' : '舒適長袖／T恤上衣', en: isHot ? 'Breathable T-Shirts' : 'Long-Sleeve Tops / Layers', ja: isHot ? '半袖Tシャツ' : '長袖トップス', 'zh-CN': isHot ? '透气短袖上衣' : '舒适长袖/打底衫', ko: isHot ? '반팔 티셔츠' : '긴팔 상의/레이어드' }, 'clothes', clothesDays + 1, 'checked', 0.2),
    mkItem('pk_bottoms', { 'zh-HK': '長褲／百搭下身', en: 'Pants / Trousers', ja: 'パンツ・ボトムス', 'zh-CN': '长裤/下装', ko: '바지 / 하의' }, 'clothes', Math.max(2, Math.ceil(clothesDays / 2)), 'checked', 0.45),
    mkItem('pk_under', { 'zh-HK': '內衣褲及襪子（組）', en: 'Underwear & Socks (sets)', ja: '下着・靴下セット', 'zh-CN': '内衣裤与袜子（套）', ko: '속옷 & 양말 세트' }, 'clothes', clothesDays + 1, 'checked', 0.08),
    mkItem('pk_sleep', { 'zh-HK': '輕便睡衣一套', en: 'Sleepwear', ja: 'ルームウェア・パジャマ', 'zh-CN': '轻便睡衣', ko: '잠옷 세트' }, 'clothes', 1, 'checked', 0.3),
    mkItem('pk_shoes', { 'zh-HK': '高緩震好行波鞋', en: 'Cushioned Walking Sneakers', ja: '歩きやすいスニーカー', 'zh-CN': '缓震耐走运动鞋', ko: '편한 워킹화/운동화' }, 'clothes', 1, 'carry_on', 0.7),

    // Tech
    mkItem('pk_powerbank', { 'zh-HK': '行動電源（須放手提行李）', en: 'Power Bank (Carry-on only)', ja: 'モバイルバッテリー（機内持込）', 'zh-CN': '充电宝（需随身手提）', ko: '보조배터리 (기내 반입 필수)' }, 'tech', 1, 'carry_on', 0.25),
    isJapan
      ? mkItem('pk_cables', { 'zh-HK': '多孔快充頭＋日本兩腳轉接／充電線', en: 'Multi-Port GaN Charger & Cables', ja: '急速充電器・USBケーブル', 'zh-CN': '多孔快充头＋数据线', ko: '멀티 고속충전기 & 케이블' }, 'tech', 1, 'carry_on', 0.25)
      : mkItem('pk_adapter', { 'zh-HK': '萬能旅行電源轉插頭＋多孔快充線', en: 'Universal Travel Power Adapter & Cables', ja: 'マルチ変換プラグ・急速充電器', 'zh-CN': '万能旅行电源转换插头＋快充线', ko: '멀티 여행용 어댑터 & 고속충전기' }, 'tech', 1, 'carry_on', 0.28),
    mkItem('pk_earphones', { 'zh-HK': '降噪耳機', en: 'Noise-Cancelling Earbuds', ja: 'イヤホン', 'zh-CN': '降噪耳机', ko: '노이즈 캔슬링 이어폰' }, 'tech', 1, 'carry_on', 0.08),

    // Toiletries
    mkItem('pk_meds', { 'zh-HK': '腸胃藥・止痛藥・膠布・休足貼', en: 'Stomach/Pain Meds & Foot Patches', ja: '常備薬・絆創膏・休足時間', 'zh-CN': '肠胃药/止痛药/创可贴', ko: '상비약 · 밴드 · 휴족시간' }, 'toiletries', 1, 'checked', 0.2),
    mkItem('pk_tissue', { 'zh-HK': '隨身紙巾・濕紙巾・酒精搓手液', en: 'Pocket Tissues & Wet Wipes', ja: 'ポケットティッシュ・除菌シート', 'zh-CN': '随身纸巾/湿巾', ko: '휴대용 티슈 · 물티슈' }, 'toiletries', 2, 'carry_on', 0.15),
    mkItem('pk_skincare', { 'zh-HK': '保濕護唇膏・基本護膚分裝', en: 'Lip Balm & Travel Skincare', ja: 'リップ・トラベル用スキンケア', 'zh-CN': '润唇膏/旅行护肤品', ko: '립밤 · 여행용 스킨케어' }, 'toiletries', 1, 'checked', 0.35),
  ];

  if (isCold) {
    items.push(
      mkItem('pk_coat', { 'zh-HK': '防風羽絨／保暖大衣', en: 'Insulated Down Coat', ja: 'ダウンジャケット・コート', 'zh-CN': '防风羽绒服/大衣', ko: '패딩 / 보온 코트' }, 'clothes', 1, 'carry_on', 0.9),
      mkItem('pk_heattech', { 'zh-HK': '發熱內衣（Heattech）', en: 'Thermal Base Layers', ja: 'ヒートテック・防寒インナー', 'zh-CN': '保暖发热内衣', ko: '히트텍 보온 내의' }, 'clothes', Math.min(4, Math.ceil(clothesDays / 2) + 1), 'checked', 0.18),
      mkItem('pk_gloves', { 'zh-HK': '冷帽・頸巾・觸控手套・暖包', en: 'Beanie, Scarf, Gloves & Hand Warmers', ja: 'マフラー・手袋・カイロ', 'zh-CN': '毛线帽/围巾/手套/暖宝宝', ko: '목도리 · 장갑 · 핫팩' }, 'clothes', 1, 'carry_on', 0.3),
    );
  } else if (isHot) {
    items.push(
      mkItem('pk_sun', { 'zh-HK': '防曬乳・太陽眼鏡・遮陽帽', en: 'Sunscreen, Sunglasses & Hat', ja: '日焼け止め・サングラス・帽子', 'zh-CN': '防晒霜/墨镜/遮阳帽', ko: '선크림 · 선글라스 · 모자' }, 'toiletries', 1, 'checked', 0.25),
      mkItem('pk_fan', { 'zh-HK': '便攜小風扇／涼感濕紙巾', en: 'Portable Mini Fan & Cooling Wipes', ja: 'ハンディファン・冷感シート', 'zh-CN': '便携小风扇/凉感湿巾', ko: '휴대용 선풍기 · 쿨링시트' }, 'gear', 1, 'carry_on', 0.2),
    );
  } else {
    items.push(
      mkItem('pk_jacket', { 'zh-HK': '防風輕便外套（應付早晚溫差）', en: 'Light Windbreaker Jacket', ja: 'ライトアウター・パーカー', 'zh-CN': '防风轻便外套', ko: '가벼운 바람막이 재킷' }, 'clothes', 1, 'carry_on', 0.45),
    );
  }

  if (isRainy) {
    items.push(
      mkItem('pk_umbrella', { 'zh-HK': '超輕晴雨折疊傘', en: 'Compact Foldable Umbrella', ja: '軽量折りたたみ傘', 'zh-CN': '超轻晴雨折叠伞', ko: '초경량 접이식 우산' }, 'gear', 1, 'carry_on', 0.22),
    );
  }

  if (actSet.has('shopping')) {
    items.push(
      mkItem(
        'pk_tote',
        isJapan
          ? { 'zh-HK': '大容量可折疊購物袋（日本膠袋收費）', en: 'Foldable Shopping Tote Bag (Paid bags in Japan)', ja: 'エコバッグ（大きめ）', 'zh-CN': '大容量折叠购物袋（日本塑料袋收费）', ko: '대용량 접이식 에코백' }
          : { 'zh-HK': '大容量可折疊環保購物袋', en: 'Foldable Eco Shopping Tote Bag', ja: 'エコバッグ（大きめ）', 'zh-CN': '大容量折叠环保购物袋', ko: '대용량 접이식 에코백' },
        'gear',
        2,
        'carry_on',
        0.1,
      ),
      mkItem('pk_zipbag', { 'zh-HK': '行李壓縮袋 / 真空袋＋電子行李秤', en: 'Compression Bags & Luggage Scale', ja: '圧縮袋・ラゲッジスケール', 'zh-CN': '行李压缩袋＋手提行李秤', ko: '압축팩 & 수하물 저울' }, 'gear', 1, 'checked', 0.25),
    );
  }

  if (actSet.has('onsen')) {
    items.push(
      mkItem('pk_onsen', { 'zh-HK': '綁髮圈・小毛巾・溫泉防水收納袋', en: 'Hair Ties & Onsen Waterproof Pouch', ja: 'ヘアゴム・温泉用防水ポーチ', 'zh-CN': '扎发绳/温泉防水收纳袋', ko: '머리끈 · 온천 방수 파우치' }, 'gear', 1, 'checked', 0.15),
    );
  }

  if (actSet.has('snow')) {
    items.push(
      mkItem('pk_snow', { 'zh-HK': '防水防滑雪靴・滑雪鏡・厚羊毛襪', en: 'Waterproof Snow Boots & Wool Socks', ja: '防水スノーブーツ・厚手ソックス', 'zh-CN': '防水防滑雪地靴/羊毛袜', ko: '방수 방한부츠 · 울 양말' }, 'clothes', 1, 'checked', 1.1),
    );
  }

  if (actSet.has('hiking')) {
    items.push(
      mkItem('pk_hike', { 'zh-HK': '防滑行山鞋・水壺・防蚊噴霧', en: 'Trail Shoes, Bottle & Repellent', ja: 'トレッキングシューズ・水筒', 'zh-CN': '防滑登山鞋/水壶', ko: '트레킹화 · 물통 · 기피제' }, 'gear', 1, 'checked', 0.8),
    );
  }

  if (actSet.has('photo')) {
    items.push(
      mkItem('pk_cam', { 'zh-HK': '相機・備用電池・SD卡・迷你腳架', en: 'Camera, Spare Batteries & SD Cards', ja: 'カメラ・予備バッテリー・SDカード', 'zh-CN': '相机/备用电池/SD卡', ko: '카메라 · 여분 배터리 · SD카드' }, 'tech', 1, 'carry_on', 0.9),
    );
  }

  if (actSet.has('family')) {
    items.push(
      mkItem('pk_kids', { 'zh-HK': '兒童退燒藥・備用衣物・輕便零食', en: 'Kids Meds, Spare Clothes & Snacks', ja: '子供用常備薬・着替え・おやつ', 'zh-CN': '儿童常备药/备用衣物', ko: '어린이 상비약 · 여벌옷 · 간식' }, 'gear', 1, 'carry_on', 0.6),
    );
  }

  return items;
}
