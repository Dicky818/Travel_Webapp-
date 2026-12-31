import type { LangCode } from '../types/travel';

export type PhrasebookCategory = 'dining' | 'allergy' | 'shopping' | 'transit' | 'emergency';

export interface PhrasebookCard {
  id: string;
  cat: PhrasebookCategory;
  jp: string;
  romaji: string;
  meaning: Record<LangCode, string>;
}

export const PHRASEBOOK_CARDS: PhrasebookCard[] = [
  {
    id: 'ph_1',
    cat: 'dining',
    jp: '2名です。予約していません。',
    romaji: 'Ni-mei desu. Yoyaku shite imasen.',
    meaning: { 'zh-HK': '我們有 2 位，沒有預約。', en: 'Table for 2, no reservation.', ja: '2名で予約なしです。', 'zh-CN': '我们有 2 位，没有预约。', ko: '2명입니다. 예약은 안 했습니다.' },
  },
  {
    id: 'ph_2',
    cat: 'dining',
    jp: '英語または写真付きのメニューはありますか？',
    romaji: 'Eigo matawa shashin-tsuki no menyū wa arimasu ka?',
    meaning: { 'zh-HK': '請問有英文或附照片的餐牌嗎？', en: 'Do you have an English or picture menu?', ja: '英語・写真メニューの確認', 'zh-CN': '请问有英文或带照片的菜单吗？', ko: '영어 또는 사진이 있는 메뉴가 있나요?' },
  },
  {
    id: 'ph_3',
    cat: 'dining',
    jp: 'おすすめは何ですか？',
    romaji: 'Osusume wa nan desu ka?',
    meaning: { 'zh-HK': '請問有什麼招牌推介？', en: 'What do you recommend?', ja: 'おすすめを尋ねる', 'zh-CN': '请问有什么招牌推荐？', ko: '추천 메뉴가 무엇인가요?' },
  },
  {
    id: 'ph_4',
    cat: 'dining',
    jp: 'お会計をお願いします。別々で支払えますか？',
    romaji: 'Okaikei o onegaishimasu. Betsubetsu de shiharaemasu ka?',
    meaning: { 'zh-HK': '麻煩埋單，請問可以分開付款嗎？', en: 'Check please. Can we pay separately?', ja: '会計・個別払いのお願い', 'zh-CN': '麻烦结账，请问可以分开付款吗？', ko: '계산 부탁드립니다. 따로 결제할 수 있나요?' },
  },
  {
    id: 'ph_5',
    cat: 'dining',
    jp: 'お水をいただけますか？',
    romaji: 'Omizu o itadakemasu ka?',
    meaning: { 'zh-HK': '請問可以給我一杯水嗎？', en: 'Could we have some water, please?', ja: 'お水をもらう', 'zh-CN': '请问可以给我一杯水吗？', ko: '물 좀 주실 수 있나요?' },
  },
  {
    id: 'ph_6',
    cat: 'allergy',
    jp: '牛肉・豚肉は食べられません。',
    romaji: 'Gyūniku / Butaniku wa taberaremasen.',
    meaning: { 'zh-HK': '我不吃牛肉／豬肉。', en: 'I cannot eat beef / pork.', ja: '牛・豚肉NGを伝える', 'zh-CN': '我不吃牛肉/猪肉。', ko: '소고기/돼지고기는 못 먹습니다.' },
  },
  {
    id: 'ph_7',
    cat: 'allergy',
    jp: '甲殻類（エビ・カニ）のアレルギーがあります。',
    romaji: 'Kōkakurui (ebi, kani) no arerugī ga arimasu.',
    meaning: { 'zh-HK': '我對甲殼類（蝦、蟹）過敏。', en: 'I have a shellfish (shrimp/crab) allergy.', ja: 'エビ・カニアレルギー伝達', 'zh-CN': '我对甲壳类（虾、蟹）过敏。', ko: '갑각류(새우, 게) 알레르기가 있습니다.' },
  },
  {
    id: 'ph_8',
    cat: 'allergy',
    jp: 'パクチー（香菜）抜きでお願いします。',
    romaji: 'Pakuchī nuki de onegaishimasu.',
    meaning: { 'zh-HK': '請不要加芫荽（香菜）。', en: 'No cilantro / coriander please.', ja: 'パクチー抜きのお願い', 'zh-CN': '请不要放香菜。', ko: '고수는 빼고 주세요.' },
  },
  {
    id: 'ph_9',
    cat: 'allergy',
    jp: 'ベジタリアンです。肉・魚・出汁は使わない料理はありますか？',
    romaji: 'Bejitarian desu. Niku, sakana, dashi nashi no ryōri wa arimasu ka?',
    meaning: { 'zh-HK': '我吃素，請問有不含肉、魚與魚介高湯的料理嗎？', en: 'I am vegetarian. Any dishes without meat, fish, or dashi?', ja: 'ベジタリアン対応確認', 'zh-CN': '我吃素，请问有不含肉、鱼及高汤的菜品吗？', ko: '채식주의자입니다. 고기, 생선, 다시가 없는 요리가 있나요?' },
  },
  {
    id: 'ph_10',
    cat: 'shopping',
    jp: '免税（タックスフリー）はできますか？パスポートを持っています。',
    romaji: 'Menzei wa dekimasu ka? Pasupōto o motte imasu.',
    meaning: { 'zh-HK': '請問可以辦免稅 (Tax-Free) 嗎？我有帶護照。', en: 'Is Tax-Free available? I have my passport.', ja: '免税手続きの確認', 'zh-CN': '请问可以办理免税吗？我带了护照。', ko: '면세(택스프리) 가능한가요? 여권을 가지고 있습니다.' },
  },
  {
    id: 'ph_11',
    cat: 'shopping',
    jp: 'このクーポンは使えますか？',
    romaji: 'Kono kūpon wa tsukaemasu ka?',
    meaning: { 'zh-HK': '請問這張優惠券可以使用嗎？', en: 'Can I use this discount coupon?', ja: 'クーポンの使用可否', 'zh-CN': '请问这张优惠券可以使用吗？', ko: '이 쿠폰을 사용할 수 있나요?' },
  },
  {
    id: 'ph_12',
    cat: 'shopping',
    jp: 'クレジットカード / Suica で払えますか？',
    romaji: 'Kurejitto kādo / Suica de haraemasu ka?',
    meaning: { 'zh-HK': '請問可以用信用卡或 Suica 付款嗎？', en: 'Can I pay by credit card or Suica?', ja: '支払い方法の確認', 'zh-CN': '请问可以用信用卡或 Suica 付款吗？', ko: '신용카드나 스이카로 결제할 수 있나요?' },
  },
  {
    id: 'ph_13',
    cat: 'shopping',
    jp: 'レジ袋を1枚ください。',
    romaji: 'Reji-bukuro o ichi-mai kudasai.',
    meaning: { 'zh-HK': '請給我一個膠袋（購物袋）。', en: 'One shopping bag please.', ja: 'レジ袋をもらう', 'zh-CN': '请给我一个购物袋。', ko: '비닐봉투 하나 주세요.' },
  },
  {
    id: 'ph_14',
    cat: 'shopping',
    jp: '新しい在庫（未開封）はありますか？',
    romaji: 'Atarashii zaiko wa arimasu ka?',
    meaning: { 'zh-HK': '請問有全新未開封的庫存嗎？', en: 'Do you have a new/unopened one in stock?', ja: '新品在庫の確認', 'zh-CN': '请问有全新未拆封的库存吗？', ko: '새 상품(미개봉) 재고가 있나요?' },
  },
  {
    id: 'ph_15',
    cat: 'transit',
    jp: 'この電車は〇〇駅に止まりますか？',
    romaji: 'Kono densha wa [Eki] ni tomarimasu ka?',
    meaning: { 'zh-HK': '請問這班電車有停〇〇站嗎？', en: 'Does this train stop at [Station]?', ja: '停車駅の確認', 'zh-CN': '请问这班电车停靠〇〇站吗？', ko: '이 열차는 〇〇역에 정차하나요?' },
  },
  {
    id: 'ph_16',
    cat: 'transit',
    jp: '大きいスーツケース用のコインロッカーはどこですか？',
    romaji: 'Ōkii sūtsukēsu-yō no koin rokkā wa doko desu ka?',
    meaning: { 'zh-HK': '請問大型行李箱專用的投幣置物櫃在哪裡？', en: 'Where are coin lockers for large suitcases?', ja: '大型ロッカーの場所', 'zh-CN': '请问大型行李箱的投币寄存柜在哪里？', ko: '큰 캐리어용 코인 로커는 어디에 있나요?' },
  },
  {
    id: 'ph_17',
    cat: 'transit',
    jp: 'ここ（住所）までお願いします。',
    romaji: 'Koko made onegaishimasu.',
    meaning: { 'zh-HK': '（搭的士）麻煩載我到這個地址。', en: 'Please take me to this address.', ja: 'タクシーで行き先指示', 'zh-CN': '（打车）麻烦送我到这个地址。', ko: '이 주소로 가주세요.' },
  },
  {
    id: 'ph_18',
    cat: 'transit',
    jp: 'ICカードのチャージはどこでできますか？',
    romaji: 'IC kādo no chāji wa doko de dekimasu ka?',
    meaning: { 'zh-HK': '請問在哪裡可以為交通 IC 卡增值？', en: 'Where can I top up my IC card?', ja: 'ICカードチャージ場所', 'zh-CN': '请问在哪里可以给交通卡充值？', ko: 'IC카드 충전은 어디서 할 수 있나요?' },
  },
  {
    id: 'ph_19',
    cat: 'transit',
    jp: 'チェックイン前／チェックアウト後に荷物を預かってもらえますか？',
    romaji: 'Chekkuin mae / ato ni nimotsu o azukatte moraemasu ka?',
    meaning: { 'zh-HK': '請問入住前／退房後可以寄存行李嗎？', en: 'Can I store my luggage before check-in / after check-out?', ja: 'ホテル荷物預かりのお願い', 'zh-CN': '请问入住前/退房后可以寄存行李吗？', ko: '체크인 전 / 체크아웃 후 짐 보관이 가능한가요?' },
  },
  {
    id: 'ph_20',
    cat: 'emergency',
    jp: 'すみません、トイレはどこですか？',
    romaji: 'Sumimasen, toire wa doko desu ka?',
    meaning: { 'zh-HK': '不好意思，請問洗手間在哪裡？', en: 'Excuse me, where is the restroom?', ja: 'トイレの場所を聞く', 'zh-CN': '不好意思，请问洗手间在哪里？', ko: '실례합니다, 화장실이 어디인가요?' },
  },
  {
    id: 'ph_21',
    cat: 'emergency',
    jp: 'パスポート／財布をなくしました。近くの交番はどこですか？',
    romaji: 'Pasupōto / Saifu o nakushimashita. Kōban wa doko desu ka?',
    meaning: { 'zh-HK': '我遺失了護照／銀包，請問最近的派出所 (Koban) 在哪裡？', en: 'I lost my passport/wallet. Where is the nearest police box (Koban)?', ja: '紛失・交番案内', 'zh-CN': '我丢了护照/钱包，请问最近的派出所在哪里？', ko: '여권/지갑을 분실했습니다. 가까운 파출소가 어디인가요?' },
  },
  {
    id: 'ph_22',
    cat: 'emergency',
    jp: '体調が悪いです。病院または薬局を教えてください。',
    romaji: 'Taichō ga warui desu. Byōin matawa yakkyoku o oshiete kudasai.',
    meaning: { 'zh-HK': '我身體不舒服，請問附近哪裡有醫院或藥局？', en: 'I feel unwell. Please tell me where a clinic or pharmacy is.', ja: '病院・薬局の案内', 'zh-CN': '我身体不舒服，请问附近哪里有医院或药店？', ko: '몸이 안 좋습니다. 근처 병원이나 약국을 알려주세요.' },
  },
];
