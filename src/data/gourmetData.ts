import type { LangCode, LocalizedText } from '../types/travel';

export type GourmetCuisine =
  | 'ramen'
  | 'sushi'
  | 'yakiniku'
  | 'izakaya'
  | 'kaisen'
  | 'tonkatsu'
  | 'cafe'
  | 'regional';

export interface GourmetLinks {
  tabelog: string;
  googleMaps: string;
  openRice: string;
  instagram: string;
}

export interface GourmetLinkable {
  city?: string;
  jpName?: string;
  name?: string | LocalizedText;
  lat?: number | string;
  lng?: number | string;
  tabelogUrl?: string;
}

export interface CuratedGourmetItem {
  id: string;
  city: string;
  cuisine: GourmetCuisine;
  jpName: string;
  name: Record<LangCode, string>;
  area: string;
  lat: number;
  lng: number;
  tabelogScore: number;
  hyakumeiten: boolean;
  priceJpy: number;
  hours: string;
  reservation: boolean;
  mustOrder: Record<LangCode, string>;
  tags: string[];
  tabelogUrl: string;
}

export const GOURMET_CUISINES: GourmetCuisine[] = [
  'ramen',
  'sushi',
  'yakiniku',
  'izakaya',
  'kaisen',
  'tonkatsu',
  'cafe',
  'regional',
];

export function buildGourmetLinks(item: GourmetLinkable): GourmetLinks {
  const localizedName = item.name && typeof item.name === 'object' ? item.name : null;
  const query = encodeURIComponent(`${item.jpName || localizedName?.ja || localizedName?.en || ''} ${item.city}`);
  const lat = Number(item.lat);
  const lng = Number(item.lng);
  return {
    tabelog:
      item.tabelogUrl ||
      `https://tabelog.com/rstLst/?vs=1&sa=${encodeURIComponent(item.city || '')}&sk=${encodeURIComponent(item.jpName || localizedName?.ja || '')}`,
    googleMaps:
      Number.isFinite(lat) && Number.isFinite(lng)
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.jpName || ''} ${lat},${lng}`)}`
        : `https://www.google.com/maps/search/?api=1&query=${query}`,
    openRice: `https://www.openrice.com/zh/japan/restaurants?what=${encodeURIComponent(item.jpName || localizedName?.['zh-HK'] || '')}`,
    instagram: `https://www.instagram.com/explore/tags/${encodeURIComponent((item.jpName || '').replace(/[\s・-]+/g, ''))}/`,
  };
}

function g(
  id: string,
  city: string,
  cuisine: GourmetCuisine,
  jpName: string,
  names: Record<LangCode, string>,
  area: string,
  lat: number,
  lng: number,
  tabelogScore: number,
  hyakumeiten: boolean,
  priceJpy: number,
  hours: string,
  reservation: boolean,
  mustOrder: Record<LangCode, string>,
  tags: string[] = [],
  tabelogUrl = '',
): CuratedGourmetItem {
  return {
    id,
    city,
    cuisine,
    jpName,
    name: names,
    area,
    lat,
    lng,
    tabelogScore,
    hyakumeiten,
    priceJpy,
    hours,
    reservation,
    mustOrder,
    tags,
    tabelogUrl,
  };
}

export const CURATED_GOURMET: CuratedGourmetItem[] = [
  // TOKYO (14)
  g('gm_tyo_1', 'tokyo', 'ramen', '麺屋 一燈', { 'zh-HK': '麵屋一燈 (新小岩)', en: 'Menya Itto', ja: '麺屋 一燈', 'zh-CN': '面屋一灯', ko: '멘야 잇토' }, '新小岩駅 3分', 35.7186, 139.8588, 3.92, true, 1450, '11:00–15:00 / 18:00–21:00', false, { 'zh-HK': '濃厚魚介雞白湯特製沾麵', en: 'Rich Seafood Chicken Tsukemen', ja: '特製濃厚魚介つけ麺', 'zh-CN': '浓厚鱼介鸡白汤特制沾面', ko: '특제 농후 어개 츠케멘' }, ['沾麵王者', '百名店']),
  g('gm_tyo_2', 'tokyo', 'ramen', '銀座 篝 本店', { 'zh-HK': '銀座 篝 本店', en: 'Ginza Kagari Main', ja: '銀座 篝 本店', 'zh-CN': '银座 篝 本店', ko: '긴자 카가리 본점' }, '銀座駅 4分', 35.6716, 139.7615, 3.74, true, 1600, '11:00–21:30', false, { 'zh-HK': '松露雞白湯拉麵', en: 'Truffle Chicken Paitan Ramen', ja: '鶏白湯SOBA トリュフ仕立て', 'zh-CN': '松露鸡白汤拉面', ko: '트러플 토리파이탄 라멘' }, ['雞白湯', '米芝蓮必比登']),
  g('gm_tyo_3', 'tokyo', 'ramen', 'AFURI 原宿', { 'zh-HK': 'AFURI 柚子鹽拉麵 (原宿)', en: 'AFURI Harajuku', ja: 'AFURI 原宿', 'zh-CN': 'AFURI 柚子盐拉面', ko: '아후리 하라주쿠' }, '原宿駅 3分', 35.6711, 139.7037, 3.58, false, 1350, '11:00–22:30', false, { 'zh-HK': '柚子鹽拉麵＋炙燒叉燒飯', en: 'Yuzu Shio Ramen & Aburi Chashu', ja: '柚子塩らーめん', 'zh-CN': '柚子盐拉面', ko: '유자 시오 라멘' }, ['清爽系', '宵夜友善']),
  g('gm_tyo_4', 'tokyo', 'yakiniku', '焼肉 ジャンボ 篠崎本店', { 'zh-HK': '燒肉 Jumbo 本郷 / 篠崎', en: 'Yakiniku Jumbo Hongo', ja: '焼肉ジャンボ 本郷店', 'zh-CN': '烧肉 Jumbo 本乡店', ko: '야키니쿠 점보 혼고' }, '本郷三丁目駅 5分', 35.7082, 139.7586, 4.12, true, 12000, '17:00–23:00', true, { 'zh-HK': '野原燒 (特選薄切沙朗配生蛋)', en: 'Nohara-yaki Sirloin w/ Egg', ja: '野原焼き', 'zh-CN': '招牌野原烧', ko: '노하라야키 (특선 등심)' }, ['A5和牛', '百名店', '需預約']),
  g('gm_tyo_5', 'tokyo', 'yakiniku', 'よろにく', { 'zh-HK': 'Yoroniku 南青山和牛', en: 'Yoroniku Minami-Aoyama', ja: 'よろにく', 'zh-CN': 'Yoroniku 南青山', ko: '요로니쿠 아오야마' }, '表参道駅 8分', 35.6619, 139.7138, 4.19, true, 15000, '17:00–23:30', true, { 'zh-HK': '松露壽喜燒和牛握壽司・Silk Loin', en: 'Silk Loin & Truffle Sukiyaki', ja: 'シルクロース・トリュフすき焼き', 'zh-CN': '丝滑里脊/松露寿喜烧', ko: '실크로스 & 트러플 스키야키' }, ['Tabelog Bronze', '全程代烤']),
  g('gm_tyo_6', 'tokyo', 'sushi', '寿司大', { 'zh-HK': '豐洲 壽司大', en: 'Sushi Dai (Toyosu)', ja: '寿司大', 'zh-CN': '丰洲 寿司大', ko: '스시다이 도요스' }, '市場前駅 2分', 35.6448, 139.7848, 3.84, true, 5500, '06:00–14:00 (水曜休)', false, { 'zh-HK': '主廚嚴選 Omakase 套餐', en: 'Omakase Set (10 pcs + 1)', ja: 'おまかせセット', 'zh-CN': '主厨严选 Omakase 套餐', ko: '오마카세 세트' }, ['豐洲市場', '清晨排隊']),
  g('gm_tyo_7', 'tokyo', 'sushi', '回し寿司 活 美登利 渋谷', { 'zh-HK': '活 美登利迴轉壽司 (澀谷西武)', en: 'Katsu Midori Shibuya', ja: '回し寿司 活 美登利 渋谷店', 'zh-CN': '活 美登利回转寿司', ko: '카츠 미도리 시부야' }, '渋谷駅 2分', 35.6602, 139.7007, 3.55, false, 3000, '11:00–22:00', false, { 'zh-HK': '極上鮪魚三貫・特大星鰻', en: 'Bluefin Tuna Trio & Whole Anago', ja: '極上本マグロ三貫・一本穴子', 'zh-CN': '特选金枪鱼三贯', ko: '참치 삼종 & 통장어 초밥' }, ['性價比高', '電子取號']),
  g('gm_tyo_8', 'tokyo', 'tonkatsu', 'とんかつ 成蔵', { 'zh-HK': '成藏炸豬排 (南阿佐谷)', en: 'Tonkatsu Narikura', ja: '成蔵', 'zh-CN': '成藏炸猪排', ko: '돈카츠 나리쿠라' }, '南阿佐ヶ谷駅 4分', 35.6979, 139.6352, 4.18, true, 4800, '11:00–14:00 / 17:30–20:00', true, { 'zh-HK': '低溫白金豚特上腰內肉炸豬排', en: 'Low-Temp White Pork Fillet Cutlet', ja: 'シャ豚ブリアンかつ', 'zh-CN': '低温白金豚炸猪排', ko: '샤톤브리앙 히레카츠' }, ['日本第一炸豬排', '需預約']),
  g('gm_tyo_9', 'tokyo', 'tonkatsu', 'とんかつ 檍 銀座店', { 'zh-HK': '炸豬排 檍 (銀座)', en: 'Tonkatsu Aoki Ginza', ja: 'とんかつ 檍 銀座店', 'zh-CN': '炸猪排 檍 银座店', ko: '돈카츠 아오키 긴자' }, '新橋/銀座駅 5分', 35.6687, 139.7606, 3.79, true, 2300, '11:00–15:00 / 17:00–20:00', false, { 'zh-HK': '林SPF豚里肌炸豬排＋喜馬拉雅岩鹽', en: 'Hayashi SPF Pork Loin w/ Rock Salt', ja: '特ロースかつ', 'zh-CN': '林SPF特选里脊炸猪排', ko: '특 로스카츠 & 히말라야 소금' }, ['SPF豚', '百名店']),
  g('gm_tyo_10', 'tokyo', 'regional', '人形町 今半 本店', { 'zh-HK': '人形町今半 壽喜燒本店', en: 'Ningyocho Imahan Main', ja: '人形町今半 本店', 'zh-CN': '人形町今半 寿喜烧本店', ko: '닌교초 이마한 본점' }, '人形町駅 2分', 35.6869, 139.7824, 3.76, true, 9500, '11:00–15:00 / 17:00–22:00', true, { 'zh-HK': '黑毛和牛極上壽喜燒午間套餐', en: 'Kuroge Wagyu Sukiyaki Lunch Course', ja: '黒毛和牛すき焼き', 'zh-CN': '黑毛和牛寿喜烧', ko: '흑모와규 스키야키' }, ['百年老店', '專人桌邊料理']),
  g('gm_tyo_11', 'tokyo', 'kaisen', 'つじ半 日本橋本店', { 'zh-HK': '日本橋海鮮丼 つじ半', en: 'Tsujihan Nihonbashi', ja: 'つじ半 日本橋本店', 'zh-CN': '日本桥海鲜丼 Tsujihan', ko: '츠지한 니혼바시 본점' }, '日本橋駅 3分', 35.6805, 139.7722, 3.74, true, 2400, '11:00–21:00', false, { 'zh-HK': '贅沢海鮮丼「松」（尾段加鯛魚高湯茶泡飯）', en: 'Zeitaku Don Matsu + Sea Bream Broth', ja: 'ぜいたく丼（松）', 'zh-CN': '豪华海鲜丼 松', ko: '제이타쿠동 마츠 + 도미육수' }, ['二吃海鮮丼', '人氣排隊']),
  g('gm_tyo_12', 'tokyo', 'izakaya', '鳥しき', { 'zh-HK': '目黑 鳥しき (燒鳥名店)', en: 'Torishiki Meguro', ja: '鳥しき', 'zh-CN': '目黑 鸟敷烧鸟', ko: '토리시키 메구로' }, '目黒駅 2分', 35.6349, 139.7155, 4.32, true, 13000, '17:00–22:00', true, { 'zh-HK': '伊達雞炭火燒鳥全餐＋親子丼', en: 'Date Chicken Yakitori Omakase', ja: 'おまかせ串コース', 'zh-CN': '伊达鸡炭火烧鸟套餐', ko: '야키토리 오마카세' }, ['米芝蓮一星', 'Tabelog Gold']),
  g('gm_tyo_13', 'tokyo', 'cafe', 'HARBS ルミネエスト新宿', { 'zh-HK': 'HARBS 水果千層蛋糕 (新宿)', en: 'HARBS Lumine Est Shinjuku', ja: 'HARBS 新宿店', 'zh-CN': 'HARBS 水果千层蛋糕', ko: '하브스 신주쿠점' }, '新宿駅 直結', 35.6914, 139.7011, 3.59, false, 1800, '11:00–21:00', false, { 'zh-HK': '招牌新鮮水果千層・草莓蛋糕', en: 'Signature Mille Crepes', ja: 'ミルクレープ', 'zh-CN': '招牌水果千层蛋糕', ko: '밀크레이프 케이크' }, ['下午茶必吃', '分量大']),
  g('gm_tyo_14', 'tokyo', 'cafe', '淺草 壽々喜園 (ななや)', { 'zh-HK': '壽々喜園 世界最濃抹茶雪糕', en: 'Suzukien Asakusa Matcha', ja: '壽々喜園 浅草本店', 'zh-CN': '寿寿喜园 7级浓度抹茶', ko: '스즈키엔 아사쿠사 말차' }, '浅草駅 6分', 35.7163, 139.7966, 3.63, false, 800, '11:00–17:00', false, { 'zh-HK': 'No.7 世界最濃郁抹茶 Gelato', en: 'Level 7 Richest Matcha Gelato', ja: '抹茶ジェラートNo.7', 'zh-CN': '7号世界最浓抹茶冰淇淋', ko: 'No.7 최고농도 말차 젤라토' }, ['淺草散步', '7級濃度']),

  // KYOTO (8)
  g('gm_kyo_1', 'kyoto', 'ramen', '麺屋 猪一', { 'zh-HK': '麵屋 豬一 (和風清湯拉麵)', en: 'Menya Inoichi', ja: '麺屋 猪一', 'zh-CN': '面屋 猪一', ko: '멘야 이노이치' }, '河原町駅 4分', 35.0017, 135.7688, 3.78, true, 1600, '11:00–14:30 / 17:30–21:00', false, { 'zh-HK': '白醬油和牛／炙燒干貝和風蕎麥', en: 'White Dashi Ramen w/ Wagyu', ja: '白醤油そば', 'zh-CN': '白酱油和风拉面', ko: '백간장 와규 라멘' }, ['米芝蓮必比登', '百名店']),
  g('gm_kyo_2', 'kyoto', 'cafe', '中村藤吉本店 宇治', { 'zh-HK': '中村藤吉 宇治本店', en: 'Nakamura Tokichi Uji', ja: '中村藤吉本店', 'zh-CN': '中村藤吉 宇治本店', ko: '나카무라 토키치 우지 본점' }, 'JR宇治駅 1分', 34.8901, 135.8012, 3.74, true, 1800, '10:00–17:30', false, { 'zh-HK': '生茶果凍抹茶芭菲・茶蕎麥麵', en: 'Maruto Parfait & Matcha Jelly', ja: 'まるとパフェ・生茶ゼリイ', 'zh-CN': '生茶果冻抹茶芭菲', ko: '마루토 파르페 & 말차 젤리' }, ['宇治必訪', '百年茶屋']),
  g('gm_kyo_3', 'kyoto', 'regional', '京都 祇園 十二段家', { 'zh-HK': '祇園 十二段家 (黑毛和牛涮涮鍋)', en: 'Gion Junidanya', ja: '祇園 十二段家', 'zh-CN': '祗园 十二段家', ko: '기온 주니다냐' }, '祇園四条駅 5分', 35.0012, 135.7751, 3.71, false, 6500, '11:30–14:00 / 17:00–20:30', true, { 'zh-HK': '元祖花見小路黑毛和牛涮涮鍋／鰻魚茶泡飯', en: 'Kyoto Wagyu Shabu-Shabu', ja: '黒毛和牛しゃぶしゃぶ', 'zh-CN': '黑毛和牛涮涮锅', ko: '흑모와규 샤부샤부' }, ['花見小路', '涮涮鍋發源']),
  g('gm_kyo_4', 'kyoto', 'regional', '嵐山よしむら', { 'zh-HK': '嵐山 よしむら (渡月橋景觀蕎麥麵)', en: 'Arashiyama Yoshimura', ja: '嵐山よしむら', 'zh-CN': '岚山吉村荞麦面', ko: '아라시야마 요시무라' }, '嵐山駅 3分', 35.0138, 135.6766, 3.66, true, 2200, '11:00–17:00', false, { 'zh-HK': '渡月橋景觀十割手打蕎麥麵＋天婦羅', en: 'Handmade Soba w/ Katsura River View', ja: '渡月膳・手打ち蕎麦', 'zh-CN': '手打荞麦面套餐', ko: '수제 소바 & 덴푸라' }, ['河景第一排', '百名店']),
  g('gm_kyo_5', 'kyoto', 'tonkatsu', '名代とんかつ かつくら 四条寺町', { 'zh-HK': '名代炸豬排 Katsukura (四條)', en: 'Katsukura Kyoto', ja: '名代とんかつ かつくら', 'zh-CN': '名代炸猪排 胜藏', ko: '카츠쿠라 교토' }, '河原町駅 3分', 35.0044, 135.7667, 3.57, false, 2200, '11:00–21:30', false, { 'zh-HK': '京丹波高原豚炸豬排＋現磨芝麻醬', en: 'Kyoto Pork Loin Cutlet & Sesame Sauce', ja: '三元豚ロースかつ', 'zh-CN': '京都三元豚炸猪排', ko: '산겐돈 로스카츠' }, ['高麗菜續加', '親子友善']),
  g('gm_kyo_6', 'kyoto', 'yakiniku', '京の焼肉処 弘 先斗町店', { 'zh-HK': '京之燒肉處 弘 (先斗町鴨川納涼)', en: 'Yakiniku Hiro Pontocho', ja: '京の焼肉処 弘 先斗町店', 'zh-CN': '京之烧肉处 弘 先斗町', ko: '야키니쿠 히로 폰토초' }, '祇園四条駅 4分', 35.0063, 135.7711, 3.63, false, 6500, '17:00–23:00', true, { 'zh-HK': '和牛一頭買綜合拼盤・京野菜燒烤', en: 'Whole-Cow Wagyu Platter', ja: '今宵限りの盛り合わせ', 'zh-CN': '和牛精选拼盘', ko: '와규 모둠 플래터' }, ['鴨川景觀', '京都人氣燒肉']),
  g('gm_kyo_7', 'kyoto', 'cafe', '% Arabica 京都嵐山店', { 'zh-HK': '% Arabica 京都嵐山咖啡', en: '% Arabica Kyoto Arashiyama', ja: '% Arabica 京都嵐山', 'zh-CN': '% Arabica 京都岚山店', ko: '% 아라비카 교토 아라시야마' }, '嵐山駅 5分', 35.014, 135.6754, 3.58, false, 700, '09:00–18:00', false, { 'zh-HK': 'Kyoto Latte 京都拿鐵', en: 'Kyoto Latte', ja: 'キョウトラテ', 'zh-CN': '京都拿铁', ko: '교토 라떼' }, ['打卡地標', '桂川河畔']),
  g('gm_kyo_8', 'kyoto', 'sushi', 'いづう (鯖姿寿司)', { 'zh-HK': '祇園 いづう (京風鯖魚壽司老舖)', en: 'Gion Izuu Sabazushi', ja: 'いづう', 'zh-CN': '祗园 Izuu 鲭鱼寿司', ko: '기온 이즈우 사바스시' }, '祇園四条駅 5分', 35.0049, 135.7749, 3.77, true, 3500, '11:00–22:00', false, { 'zh-HK': '百年昆布包捲鯖魚押壽司', en: 'Traditional Kyoto Mackerel Sushi', ja: '鯖姿寿司', 'zh-CN': '传统昆布鲭鱼寿司', ko: '전통 고등어 초밥' }, ['創業240年', '可外帶']),

  // OSAKA (8)
  g('gm_osa_1', 'osaka', 'ramen', '人類みな麺類', { 'zh-HK': '人類みな麺類 (南方貝類醬油拉麵)', en: 'Jinrui Mina Menrui', ja: '人類みな麺類', 'zh-CN': '人类みな面类', ko: '진루이 미나 멘루이' }, '西中島南方駅 1分', 34.7259, 135.5015, 3.79, true, 1250, '10:00–03:00', false, { 'zh-HK': '原點 / macro 貝汁厚切叉燒拉麵', en: 'Macro Clam Soy Ramen & Thick Chashu', ja: 'らーめん macro', 'zh-CN': '贝汁厚切叉烧拉面', ko: '조개 육수 라멘 macro' }, ['大阪拉麵傳奇', '百名店']),
  g('gm_osa_2', 'osaka', 'regional', '美津の (お好み焼き)', { 'zh-HK': '道頓堀 美津乃大阪燒', en: 'Mizuno Okonomiyaki', ja: '美津の', 'zh-CN': '道顿堀 美津乃大阪烧', ko: '미즈노 오코노미야키' }, 'なんば駅 4分', 34.6682, 135.5023, 3.74, true, 1950, '11:00–21:00', false, { 'zh-HK': '100%山藥泥燒（山芋焼）＋貝柱豚肉大阪燒', en: 'Yamaimo-yaki (Pure Mountain Yam)', ja: '山芋焼・美津の焼', 'zh-CN': '招牌山药大阪烧', ko: '야마이모야키 (산마 오코노미야키)' }, ['米芝蓮必比登', '百名店']),
  g('gm_osa_3', 'osaka', 'regional', 'わなか 道頓堀店', { 'zh-HK': '章魚燒道樂 わなか (千日前/道頓堀)', en: 'Takoyaki Wanaka', ja: 'たこ焼道楽 わなか', 'zh-CN': '章鱼烧道乐 Wanaka', ko: '타코야키 와나카' }, 'なんば駅 3分', 34.6669, 135.5036, 3.63, false, 700, '10:30–22:30', false, { 'zh-HK': '四味拼盤（原味醬汁・岩鹽・明太子・蔥醋）', en: 'Oiri 4-Flavor Takoyaki Set', ja: 'おおいり（4種盛り）', 'zh-CN': '四拼章鱼烧', ko: '4가지 맛 타코야키 세트' }, ['外脆內流心', '街頭小食']),
  g('gm_osa_4', 'osaka', 'kaisen', 'かに道楽 道頓堀本店', { 'zh-HK': '蟹道樂 道頓堀本店', en: 'Kani Doraku Dotonbori Main', ja: 'かに道楽 道頓堀本店', 'zh-CN': '蟹道乐 道顿堀本店', ko: '카니도라쿠 도톤보리 본점' }, 'なんば駅 3分', 34.6688, 135.5008, 3.55, false, 7500, '11:00–22:00', true, { 'zh-HK': '雪場蟹會席料理・炭烤蟹腳・蟹肉釜飯', en: 'Snow Crab Kaiseki & Charcoal Crab', ja: 'かに会席・焼かに・かに釜飯', 'zh-CN': '松叶蟹怀石套餐', ko: '대게 가이세키 & 숯불 구이' }, ['大蟹招牌地標', '午市優惠']),
  g('gm_osa_5', 'osaka', 'yakiniku', '板前焼肉 一斗 心斎橋本店', { 'zh-HK': '板前燒肉 一斗 (心齋橋)', en: 'Itamae Yakiniku Itto', ja: '板前焼肉 一斗', 'zh-CN': '板前烧肉 一斗', ko: '이타마에 야키니쿠 잇토' }, '長堀橋駅 4分', 34.6716, 135.5048, 3.68, false, 6800, '17:00–23:30', true, { 'zh-HK': '厚切特選牛舌・佐賀宮崎 A5 和牛拼盤', en: 'Thick-Cut Ox Tongue & A5 Wagyu', ja: '厚切り特上タン・黒毛和牛盛り', 'zh-CN': '厚切牛舌与A5和牛', ko: '두툼한 우설 & A5 와규' }, ['高性價比和牛', '中文菜單']),
  g('gm_osa_6', 'osaka', 'izakaya', '串かつ だるま 新世界総本店', { 'zh-HK': '元祖串炸達摩 (新世界總本店)', en: 'Kushikatsu Daruma Shinsekai', ja: '串かつだるま 新世界総本店', 'zh-CN': '元祖串炸达摩 新世界总店', ko: '쿠시카츠 다루마 신세카이' }, '動物園前駅 4分', 34.6515, 135.5064, 3.56, false, 2200, '11:00–22:30', false, { 'zh-HK': '通天閣串炸套餐（元祖牛肉・蝦・蘆筍）', en: 'Shinsekai Kushikatsu Assortment', ja: '新世界セット（元祖牛・海老）', 'zh-CN': '新世界炸串套餐', ko: '신세카이 꼬치튀김 세트' }, ['通天閣地標', '禁止二次沾醬']),
  g('gm_osa_7', 'osaka', 'tonkatsu', 'とんかつ マンジェ', { 'zh-HK': 'Manger 傳說級炸豬排 (八尾)', en: 'Tonkatsu Manger', ja: 'とんかつ マンジェ', 'zh-CN': 'Manger 炸猪排', ko: '돈카츠 만제' }, '八尾駅 5分', 34.6213, 135.6033, 4.15, true, 3600, '11:00–14:00 / 17:00–20:30', false, { 'zh-HK': 'TOKYO-X 夢幻黑豬排＋松露鹽', en: 'TOKYO-X Pork Cutlet w/ Truffle Salt', ja: 'TOKYO-X 特上ロースかつ', 'zh-CN': 'TOKYO-X 梦幻黑猪排', ko: 'TOKYO-X 돈카츠' }, ['關西第一炸豬排', '現場登記']),
  g('gm_osa_8', 'osaka', 'cafe', 'りくろーおじさんの店 なんば本店', { 'zh-HK': '老爺爺起司蛋糕 (難波本店)', en: 'Rikuro Ojisan Namba', ja: 'りくろーおじさんの店 なんば本店', 'zh-CN': 'Rikuro 老爷爷芝士蛋糕', ko: '리쿠로 오지상 난바 본점' }, 'なんば駅 2分', 34.6662, 135.5021, 3.65, false, 965, '09:00–20:00', false, { 'zh-HK': '現烤搖鈴起司蛋糕（加葡萄乾）', en: 'Freshly Baked Jiggly Cheesecake', ja: '焼きたてチーズケーキ', 'zh-CN': '现烤摇铃芝士蛋糕', ko: '갓 구운 수플레 치즈케이크' }, ['出爐搖鈴', '伴手禮首選']),

  // HOKKAIDO / SAPPORO (4)
  g('gm_spk_1', 'sapporo', 'ramen', 'えびそば一幻 総本店', { 'zh-HK': '一幻拉麵 總本店 (札幌甜蝦濃湯)', en: 'Ebisoba Ichigen Main', ja: 'えびそば一幻 総本店', 'zh-CN': '一幻拉面 总本店', ko: '에비소바 이치겐 본점' }, '東本願寺前 3分', 43.0487, 141.3474, 3.74, true, 1050, '11:00–03:00', false, { 'zh-HK': '濃郁鮮蝦味噌拉麵（そのまま／ほどほど）', en: 'Rich Shrimp Miso Ramen', ja: 'えびみそ（そのまま）', 'zh-CN': '浓厚鲜虾味噌拉面', ko: '새우 미소 라멘' }, ['北海道必吃', '百名店']),
  g('gm_spk_2', 'sapporo', 'regional', 'スープカリー GARAKU 札幌本店', { 'zh-HK': '湯咖哩 GARAKU 札幌本店', en: 'Soup Curry GARAKU', ja: 'スープカリー GARAKU', 'zh-CN': '汤咖喱 GARAKU 札幌本店', ko: '스프카레 가라쿠 삿포로' }, '大通駅 4分', 43.0575, 141.3563, 3.72, true, 1650, '11:30–15:30 / 17:00–21:00', false, { 'zh-HK': '嫩燉知床雞腿＋北海道烤蔬菜湯咖哩', en: 'Braised Chicken Leg Soup Curry', ja: 'やわらかチキンレッグと野菜', 'zh-CN': '嫩鸡腿北海道蔬菜汤咖喱', ko: '치킨 레그 & 야채 스프카레' }, ['札幌名物', '和風高湯底']),
  g('gm_spk_3', 'sapporo', 'yakiniku', '成吉思汗 だるま 本店', { 'zh-HK': '達摩 成吉思汗烤羊肉本店', en: 'Genghis Khan Daruma Main', ja: '成吉思汗 だるま 本店', 'zh-CN': '达摩 成吉思汗烤羊肉', ko: '징기스칸 다루마 본점' }, 'すすきの駅 4分', 43.0537, 141.3526, 3.75, true, 3200, '17:00–03:00', false, { 'zh-HK': '特選成吉思汗烤羊肩肉配洋蔥', en: 'Charcoal Grilled Lamb Jingisukan', ja: '上肉・成吉思汗', 'zh-CN': '炭火成吉思汗烤羊肉', ko: '특상 양고기 징기스칸' }, ['薄野宵夜', '百名店']),
  g('gm_spk_4', 'sapporo', 'kaisen', '札幌二条市場 大磯', { 'zh-HK': '二條市場 大磯 (海膽干貝蟹丼)', en: 'Nijo Market Oiso', ja: '札幌二条市場 大磯', 'zh-CN': '二条市场 大矶海鲜丼', ko: '니조시장 오이소' }, '大通駅 5分', 43.0585, 141.3587, 3.59, false, 3800, '07:30–20:30', false, { 'zh-HK': '大磯三色丼（馬糞海膽・鮭魚卵・帝王蟹）', en: 'Uni, Ikura & King Crab Don', ja: 'うに・いくら・かに三色丼', 'zh-CN': '海胆鱼籽蟹肉三色丼', ko: '우니 · 이쿠라 · 게 삼색동' }, ['早午餐首選', '直送海產']),

  // FUKUOKA (3)
  g('gm_fuk_1', 'fukuoka', 'ramen', '博多一双 博多駅東本店', { 'zh-HK': '博多一双 豚骨卡布奇諾拉麵', en: 'Hakata Issou Main', ja: '博多一双 博多駅東本店', 'zh-CN': '博多一双 豚骨拉面', ko: '하카타 잇소 본점' }, '博多駅 5分', 33.5881, 130.4267, 3.74, true, 1000, '11:00–24:00', false, { 'zh-HK': '極濃豚骨泡沫特製拉麵＋明太子飯', en: 'Tonkotsu Cappuccino Ramen', ja: '特製ラーメン（豚骨カプチーノ）', 'zh-CN': '特制浓厚豚骨泡沫拉面', ko: '특제 돈코츠 카푸치노 라멘' }, ['博多豚骨代表', '百名店']),
  g('gm_fuk_2', 'fukuoka', 'regional', '博多もつ鍋 おおやま 本店', { 'zh-HK': '博多牛腸鍋 大山 本店', en: 'Motsunabe Oyama Main', ja: '博多もつ鍋 おおやま', 'zh-CN': '博多牛肠锅 大山', ko: '모츠나베 오오야마 본점' }, '祇園駅 3分', 33.5931, 130.4128, 3.62, false, 3500, '16:00–23:00', true, { 'zh-HK': '九州味噌和牛牛腸鍋＋馬肉刺身', en: 'Miso Wagyu Beef Intestine Hotpot', ja: '博多もつ鍋（みそ味）', 'zh-CN': '九州味噌牛肠锅', ko: '미소 와규 모츠나베' }, ['福岡名物', '一人鍋友善']),
  g('gm_fuk_3', 'fukuoka', 'izakaya', '中洲屋台 ぴょんきち', { 'zh-HK': '中洲屋台街 (豚骨拉麵與炒拉麵)', en: 'Nakasu Yatai Street', ja: '中洲屋台街', 'zh-CN': '中洲屋台街', ko: '나카스 포장마차 거리' }, '中洲川端駅 5分', 33.5906, 130.4083, 3.52, false, 2000, '18:30–01:00', false, { 'zh-HK': '博多屋台炒拉麵・明太子玉子燒', en: 'Yatai Yaki-Ramen & Mentaiko Tamago', ja: '焼きラーメン・明太玉子焼き', 'zh-CN': '屋台炒拉面/明太子玉子烧', ko: '야키라멘 & 명란 계란말이' }, ['道地夜市文化', '現金為主']),

  // NAGOYA (3)
  g('gm_ngo_1', 'nagoya', 'regional', 'あつた蓬莱軒 本店', { 'zh-HK': '熱田蓬萊軒 鰻魚飯三吃元祖', en: 'Atsuta Horaiken Main', ja: 'あつた蓬莱軒 本店', 'zh-CN': '热田蓬莱轩 鳗鱼饭三吃', ko: '아츠타 호라이켄 본점' }, '伝馬町駅 7分', 35.1204, 136.9061, 3.82, true, 4600, '11:30–14:00 / 16:30–20:30', false, { 'zh-HK': '元祖炭燒鰻魚飯三吃 (ひつまぶし)', en: 'Hitsumabushi (3-Way Grilled Eel)', ja: 'ひつまぶし', 'zh-CN': '招牌鳗鱼饭三吃', ko: '히츠마부시 (장어덮밥 삼식)' }, ['創業150年', '百名店']),
  g('gm_ngo_2', 'nagoya', 'regional', '矢場とん 矢場町本店', { 'zh-HK': '矢場とん 味噌炸豬排本店', en: 'Yabaton Yabacho Main', ja: '矢場とん 矢場町本店', 'zh-CN': '矢场猪排 味噌炸猪排', ko: '야바톤 본점' }, '矢場町駅 3分', 35.1619, 136.9078, 3.61, false, 1900, '11:00–21:00', false, { 'zh-HK': '鐵板八丁赤味噌里肌豬排', en: 'Teppan Miso Pork Cutlet', ja: '鉄板とんかつ', 'zh-CN': '铁板味噌炸猪排', ko: '철판 미소 돈카츠' }, ['名古屋名物', '桌邊淋醬']),
  g('gm_ngo_3', 'nagoya', 'izakaya', '世界の山ちゃん 本店', { 'zh-HK': '世界的小山 夢幻炸雞翅', en: 'Sekai no Yamachan Main', ja: '世界の山ちゃん 本店', 'zh-CN': '世界的小山 炸鸡翅', ko: '세카이노 야마찬 본점' }, '栄駅 4分', 35.1672, 136.9125, 3.49, false, 2200, '17:00–23:30', false, { 'zh-HK': '黑胡椒夢幻手羽先 (炸雞翼)', en: 'Maboroshi no Tebasaki Wings', ja: '幻の手羽先', 'zh-CN': '梦幻黑胡椒炸鸡翅', ko: '환상의 닭날개 튀김 테바사키' }, ['下酒絕配', '外帶也行']),

  // OKINAWA (2)
  g('gm_oka_1', 'okinawa', 'yakiniku', '琉球の牛 恩納本館', { 'zh-HK': '琉球之牛 (恩納縣產和牛燒肉)', en: 'Ryukyu no Ushi Onna', ja: '琉球の牛 恩納本館', 'zh-CN': '琉球之牛 恩纳本馆', ko: '류큐노 우시 온나 본관' }, '恩納村 冨着', 26.4628, 127.8104, 3.67, false, 7000, '17:00–22:30', true, { 'zh-HK': '沖繩県產頂級和牛あぶり握壽司＆燒肉套餐', en: 'Okinawa Wagyu & Aburi Sushi Set', ja: '県産和牛特選盛り', 'zh-CN': '冲绳和牛烧肉套餐', ko: '오키나와 와규 특선 세트' }, ['必預約', '沖繩代表燒肉']),
  g('gm_oka_2', 'okinawa', 'regional', 'ポークたまごおにぎり 牧志市場', { 'zh-HK': '豬肉蛋飯糰 牧志市場本店', en: 'Pork Tamago Onigiri Makishi', ja: 'ポークたまごおにぎり本店', 'zh-CN': '猪肉蛋饭团 牧志市场本店', ko: '포크타마고 오니기리 마키시' }, '牧志駅 8分', 26.2143, 127.6881, 3.57, false, 650, '07:00–17:30', false, { 'zh-HK': '炸島豆腐厚味噌 / 炸苦瓜豬肉蛋飯糰', en: 'Fried Bitter Melon & Tofu Pork Onigiri', ja: 'ゴーヤ天ぷら・島豆腐ポーたま', 'zh-CN': '炸岛豆腐/苦瓜猪肉蛋饭团', ko: '고야 튀김 / 두부 포크 오니기리' }, ['國際通早餐', '現點現做']),
];
