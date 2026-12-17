let cachedRailwaysPromise = null;
let cachedStationsPromise = null;

// Google Encoded Polyline5 decoder (1e5 precision)
export function decodePolyline5(str, factor = 1e5) {
  if (!str || typeof str !== 'string') return [];
  const coords = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const len = str.length;

  while (index < len) {
    let result = 0;
    let shift = 0;
    let b;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < len);
    lat += (result & 1) !== 0 ? ~(result >> 1) : result >> 1;

    if (index >= len) break;
    result = 0;
    shift = 0;
    do {
      b = str.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20 && index < len);
    lng += (result & 1) !== 0 ? ~(result >> 1) : result >> 1;

    coords.push([lat / factor, lng / factor]);
  }
  return coords;
}

const OFFICIAL_COLOR_RULES = [
  [/東海道新幹線/, '#0066cc'],
  [/山陽新幹線/, '#0284c7'],
  [/九州新幹線|西九州新幹線/, '#dc2626'],
  [/東北新幹線|北海道新幹線/, '#16a34a'],
  [/上越新幹線/, '#ea580c'],
  [/北陸新幹線/, '#7c3aed'],
  [/山形新幹線/, '#d97706'],
  [/秋田新幹線/, '#db2777'],
  [/山手線/, '#80c241'],
  [/京浜東北|根岸線/, '#00b2e5'],
  [/中央線|中央本線|中央特快/, '#f15a22'],
  [/総武|横須賀/, '#0067c0'],
  [/湘南新宿/, '#e21f26'],
  [/埼京線/, '#00ac9a'],
  [/京葉線/, '#c9252f'],
  [/銀座線/, '#ff9500'],
  [/丸ノ内線/, '#f62e36'],
  [/日比谷線/, '#64748b'],
  [/東西線/, '#009bbf'],
  [/千代田線/, '#00bb85'],
  [/有楽町線/, '#c1a470'],
  [/半蔵門線/, '#8f76d6'],
  [/副都心線/, '#9c5e31'],
  [/浅草線/, '#e85298'],
  [/三田線/, '#0079c2'],
  [/大江戸線/, '#b6007a'],
  [/大阪環状線|御堂筋線/, '#e5171f'],
  [/谷町線/, '#522886'],
  [/四つ橋線/, '#0078ba'],
  [/阪急/, '#7c2d12'],
  [/京阪/, '#0f766e'],
  [/近鉄|近畿日本/, '#b91c1c'],
  [/南海/, '#1d4ed8'],
  [/京成|スカイライナー/, '#005aaa'],
  [/小田急/, '#0d82c7'],
  [/東急/, '#da0442'],
  [/京王/, '#dd0077'],
];

const CAT_DEFAULT_COLOR = {
  shinkansen: '#0066cc',
  jr: '#15803d',
  metro: '#0284c7',
  private: '#ea580c',
  other: '#7c3aed',
};

export function resolveOfficialRailColor(lineName = '', operator = '', catGroup = 'jr', rawCol = '') {
  if (rawCol && /^#[0-9a-f]{3,6}$/i.test(rawCol)) return rawCol;
  const hay = `${lineName} ${operator}`;
  for (const [re, col] of OFFICIAL_COLOR_RULES) {
    if (re.test(hay)) return col;
  }
  return CAT_DEFAULT_COLOR[catGroup] || '#0b5cab';
}

export function normalizeRailCategory(rawCat = '') {
  if (rawCat === 'shinkansen' || rawCat === 'jr' || rawCat === 'metro' || rawCat === 'private') {
    return rawCat;
  }
  return 'other';
}

const KANJI_FOLD = [
  ['站', '駅'],
  ['東', '東'],
  ['东', '東'],
  ['關', '関'],
  ['关', '関'],
  ['澀', '渋'],
  ['涩', '渋'],
  ['淺', '浅'],
  ['浅', '浅'],
  ['廣', '広'],
  ['广', '広'],
  ['難', '難'],
  ['难', '難'],
  ['濱', '浜'],
  ['浜', '浜'],
  ['櫻', '桜'],
  ['樱', '桜'],
  ['鐵', '鉄'],
  ['铁', '鉄'],
  ['線', '線'],
  ['线', '線'],
  ['國', '国'],
  ['国', '国'],
  ['澤', '沢'],
  ['泽', '沢'],
  ['島', '島'],
  ['岛', '島'],
  ['岡', '岡'],
  ['冈', '岡'],
  ['龜', '亀'],
  ['龟', '亀'],
  ['橫', '横'],
  ['横', '横'],
  ['齋', '斎'],
  ['斋', '斎'],
  ['臺', '台'],
  ['台', '台'],
  ['萬', '万'],
  ['万', '万'],
  ['寶', '宝'],
  ['宝', '宝'],
  ['鶴', '鶴'],
  ['鹤', '鶴'],
  ['龍', '竜'],
  ['龙', '竜'],
  ['新幹線', '新幹線'],
  ['新干线', '新幹線'],
  ['地鐵', '地下鉄'],
  ['地铁', '地下鉄'],
  ['輕井澤', '軽井沢'],
  ['轻井泽', '軽井沢'],
  ['機場', '空港'],
  ['机场', '空港'],
];

export function normalizeJpQuery(str = '') {
  let out = String(str || '')
    .normalize('NFKC')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .trim()
    .toLowerCase();
  for (const [from, to] of KANJI_FOLD) {
    out = out.replaceAll(from.toLowerCase(), to.toLowerCase());
  }
  return out;
}

const AMUSEMENT_RE = /(?:遊園地|ジェットコースター|キッズ|ミニSL|ミニ鉄道|ゴーカート|サファリ|ウエスタンリバー|動植物園|動物園|サイクルモノレール|スカイサイクル|ディズニーシー・エレクトリック)/;

export function loadNationwideRailways() {
  if (!cachedRailwaysPromise) {
    cachedRailwaysPromise = import('../data/nationwide/jp-all-railways.json')
      .then((mod) => mod.default || mod)
      .then((raw) => {
        const lines = (raw.lines || [])
          .filter((ln) => ln && ln.c !== 'cable_ropeway' && !AMUSEMENT_RE.test(ln.n || ''))
          .map((ln) => {
            const catGroup = normalizeRailCategory(ln.c);
            const color = resolveOfficialRailColor(ln.n, ln.o, catGroup, ln.col);
            const segments = Array.isArray(ln.p) ? ln.p.map((p) => decodePolyline5(p)) : [];
            return {
              id: ln.id,
              n: ln.n || '',
              o: ln.o || '',
              c: ln.c,
              catGroup,
              color,
              st: Number(ln.st) || 0,
              km: Number(ln.km) || 0,
              bb: ln.bb || null,
              segments,
              searchKey: normalizeJpQuery(`${ln.n || ''} ${ln.o || ''} ${ln.c || ''}`),
            };
          });
        return {
          meta: raw.meta || { lineCount: lines.length },
          operators: raw.operators || [],
          lines,
        };
      })
      .catch((err) => {
        cachedRailwaysPromise = null;
        throw err;
      });
  }
  return cachedRailwaysPromise;
}

export function loadNationwideStations() {
  if (!cachedStationsPromise) {
    cachedStationsPromise = import('../data/nationwide/jp-all-stations.json')
      .then((mod) => mod.default || mod)
      .then((raw) => {
        const ops = raw.o || [];
        const lineNames = raw.l || [];
        const cats = raw.c || [];
        const stations = (raw.s || []).map((row, idx) => {
          const name = row[0] || '';
          const lat = Number(row[1]);
          const lng = Number(row[2]);
          // Schema: [name, lat, lng, lineIdxs (raw.l), opIdxs (raw.o), catIdx (raw.c), enName]
          const lList = (row[3] || []).map((i) => lineNames[i]).filter(Boolean);
          const opList = (row[4] || []).map((i) => ops[i]).filter(Boolean);
          const rawCat = cats[row[5]] || 'jr';
          const enName = row[6] || '';
          return {
            id: `jp_st_${idx}`,
            name,
            jpName: name,
            enName,
            lat,
            lng,
            operator: opList.join(' / '),
            operators: opList,
            lines: lList,
            catGroup: normalizeRailCategory(rawCat),
            rawCat,
            searchKey: normalizeJpQuery(`${name} ${enName} ${opList.join(' ')} ${lList.join(' ')}`),
          };
        });
        return {
          total: stations.length,
          stations,
        };
      })
      .catch((err) => {
        cachedStationsPromise = null;
        throw err;
      });
  }
  return cachedStationsPromise;
}
