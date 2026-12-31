import { haversineKm } from '../utils/geo';

export type LatLngTuple = [number, number];
export type RailBBox = [number, number, number, number];
export type RailCategoryGroup = 'shinkansen' | 'jr' | 'metro' | 'private' | 'other';

export interface NationwideRailLine {
  id: string;
  n: string;
  o: string;
  c: string;
  catGroup: RailCategoryGroup;
  color: string;
  st: number;
  km: number;
  bb: RailBBox | null;
  segments: LatLngTuple[][];
  searchKey: string;
}

export interface NationwideRailwaysMeta {
  source?: string;
  lineCount: number;
  operatorCount?: number;
  stationCount?: number;
  [key: string]: unknown;
}

export interface NationwideRailwaysDataset {
  meta: NationwideRailwaysMeta;
  operators: string[];
  lines: NationwideRailLine[];
}

export interface ExpressRealTrackLeg {
  lineName: string;
  operatorPattern?: string;
  full?: boolean;
  from?: LatLngTuple;
  to?: LatLngTuple;
  maxSnapKm?: number;
}

export interface ExpressTrainStopCoord {
  lat?: number;
  lng?: number;
  [key: string]: unknown;
}

export interface ExpressTrainLike {
  realTrackLegs?: ExpressRealTrackLeg[];
  stops?: ExpressTrainStopCoord[];
  [key: string]: unknown;
}

export interface ResolvedRailSegments {
  segments: LatLngTuple[][];
  bb: RailBBox | null;
}

export interface NationwideStation {
  id: string;
  name: string;
  jpName: string;
  enName: string;
  lat: number;
  lng: number;
  operator: string;
  operators: string[];
  lines: string[];
  catGroup: RailCategoryGroup;
  rawCat: string;
  searchKey: string;
}

export interface NationwideStationsDataset {
  total: number;
  stations: NationwideStation[];
}

interface RawRailLineJson {
  id: string;
  n?: string;
  o?: string;
  c?: string;
  col?: string;
  st?: number;
  km?: number;
  bb?: RailBBox | null;
  p?: string[];
}

interface RawNationwideRailwaysJson {
  meta?: NationwideRailwaysMeta;
  operators?: string[];
  lines?: RawRailLineJson[];
}

type RawStationTuple = [string, number, number, number[]?, number[]?, number?, string?];

interface RawNationwideStationsJson {
  o?: string[];
  l?: string[];
  c?: string[];
  s?: RawStationTuple[];
}

interface SlicedSegmentCandidate {
  pts: LatLngTuple[];
  distSum: number;
  len: number;
}

let cachedRailwaysPromise: Promise<NationwideRailwaysDataset> | null = null;
let cachedStationsPromise: Promise<NationwideStationsDataset> | null = null;

// Google Encoded Polyline5 decoder (1e5 precision)
export function decodePolyline5(str: string, factor = 1e5): LatLngTuple[] {
  if (!str || typeof str !== 'string') return [];
  const coords: LatLngTuple[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const len = str.length;

  while (index < len) {
    let result = 0;
    let shift = 0;
    let b: number;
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

const OFFICIAL_COLOR_RULES: ReadonlyArray<readonly [RegExp, string]> = [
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

const CAT_DEFAULT_COLOR: Record<RailCategoryGroup, string> = {
  shinkansen: '#0066cc',
  jr: '#15803d',
  metro: '#0284c7',
  private: '#ea580c',
  other: '#7c3aed',
};

export function resolveOfficialRailColor(
  lineName = '',
  operator = '',
  catGroup: RailCategoryGroup | string = 'jr',
  rawCol = '',
): string {
  if (rawCol && /^#[0-9a-f]{3,6}$/i.test(rawCol)) return rawCol;
  const hay = `${lineName} ${operator}`;
  for (const [re, col] of OFFICIAL_COLOR_RULES) {
    if (re.test(hay)) return col;
  }
  return CAT_DEFAULT_COLOR[catGroup as RailCategoryGroup] || '#0b5cab';
}

export function normalizeRailCategory(rawCat = ''): RailCategoryGroup {
  if (rawCat === 'shinkansen' || rawCat === 'jr' || rawCat === 'metro' || rawCat === 'private') {
    return rawCat;
  }
  return 'other';
}

const KANJI_FOLD: ReadonlyArray<readonly [string, string]> = [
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
  ['鐵', '鉄'],
  ['铁', '鉄'],
  ['線', '線'],
  ['线', '線'],
  ['濱', '浜'],
  ['滨', '浜'],
  ['澤', '沢'],
  ['泽', '沢'],
  ['櫻', '桜'],
  ['樱', '桜'],
  ['島', '島'],
  ['岛', '島'],
  ['岡', '岡'],
  ['冈', '岡'],
  ['鹽', '塩'],
  ['盐', '塩'],
  ['國', '国'],
  ['国', '国'],
  ['灣', '湾'],
  ['湾', '湾'],
  ['學', '学'],
  ['学', '学'],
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

export function normalizeJpQuery(str = ''): string {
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

const AMUSEMENT_RE =
  /(?:遊園地|ジェットコースター|キッズ|ミニSL|ミニ鉄道|ゴーカート|サファリ|ウエスタンリバー|動植物園|動物園|サイクルモノレール|スカイサイクル|ディズニーシー・エレクトリック)/;

// Slice a single decoded polyline between the nearest vertices to fromPt & toPt
function sliceSingleSegment(
  seg: LatLngTuple[],
  fromPt: LatLngTuple,
  toPt: LatLngTuple,
  maxSnapKm = 9,
): SlicedSegmentCandidate | null {
  if (!Array.isArray(seg) || seg.length < 2) return null;
  let bestA = { idx: -1, dist: Infinity };
  let bestB = { idx: -1, dist: Infinity };
  for (let i = 0; i < seg.length; i += 1) {
    const dA = haversineKm(seg[i], fromPt);
    if (dA < bestA.dist) bestA = { idx: i, dist: dA };
    const dB = haversineKm(seg[i], toPt);
    if (dB < bestB.dist) bestB = { idx: i, dist: dB };
  }
  if (bestA.dist > maxSnapKm || bestB.dist > maxSnapKm) return null;
  const lo = Math.min(bestA.idx, bestB.idx);
  const hi = Math.max(bestA.idx, bestB.idx);
  if (hi - lo < 1) return null;
  const sliced = seg.slice(lo, hi + 1);
  let len = 0;
  for (let i = 1; i < sliced.length; i += 1) {
    len += haversineKm(sliced[i - 1], sliced[i]);
  }
  return { pts: sliced, distSum: bestA.dist + bestB.dist, len };
}

// Extract real OSM polyline segments along `line` between `fromPt` and `toPt`
// Splits contiguous sub-runs on bbox fallback so no diagonal jump lines are ever drawn
export function sliceLineBetween(
  line: Pick<NationwideRailLine, 'segments'> | null | undefined,
  fromPt: LatLngTuple,
  toPt: LatLngTuple,
  maxSnapKm = 9,
): LatLngTuple[][] {
  if (!line?.segments?.length) return [];
  const candidates: SlicedSegmentCandidate[] = [];
  for (const seg of line.segments) {
    const hit = sliceSingleSegment(seg, fromPt, toPt, maxSnapKm);
    if (hit) candidates.push(hit);
  }
  if (candidates.length > 0) {
    candidates.sort((a, b) =>
      Math.abs(a.distSum - b.distSum) > 1.5 ? a.distSum - b.distSum : a.len - b.len,
    );
    return [candidates[0].pts];
  }

  // Fallback for multi-segment lines: extract contiguous sub-runs inside padded bounding box
  const minLat = Math.min(fromPt[0], toPt[0]) - 0.08;
  const maxLat = Math.max(fromPt[0], toPt[0]) + 0.08;
  const minLng = Math.min(fromPt[1], toPt[1]) - 0.08;
  const maxLng = Math.max(fromPt[1], toPt[1]) + 0.08;
  const runs: LatLngTuple[][] = [];
  for (const seg of line.segments) {
    let current: LatLngTuple[] = [];
    for (const pt of seg) {
      const inside = pt[0] >= minLat && pt[0] <= maxLat && pt[1] >= minLng && pt[1] <= maxLng;
      if (inside) {
        current.push(pt);
      } else {
        if (current.length >= 2) runs.push(current);
        current = [];
      }
    }
    if (current.length >= 2) runs.push(current);
  }
  return runs;
}

export function computeSegmentsBounds(segments: LatLngTuple[][] = []): RailBBox | null {
  let s = Infinity;
  let w = Infinity;
  let n = -Infinity;
  let e = -Infinity;
  let count = 0;
  for (const seg of segments) {
    for (const pt of seg || []) {
      if (!Array.isArray(pt) || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
      if (pt[0] < s) s = pt[0];
      if (pt[0] > n) n = pt[0];
      if (pt[1] < w) w = pt[1];
      if (pt[1] > e) e = pt[1];
      count += 1;
    }
  }
  return count >= 2 ? [s, w, n, e] : null;
}

// Complete JR East shared-corridor Shinkansen lines back to Tokyo Station using real OSM tracks
const SHARED_SHINKANSEN_ANCHORS: Record<
  'TOKYO' | 'OMIYA' | 'TAKASAKI' | 'FUKUSHIMA' | 'SENDAI' | 'MORIOKA',
  LatLngTuple
> = {
  TOKYO: [35.6812, 139.7671],
  OMIYA: [35.9063, 139.624],
  TAKASAKI: [36.3224, 139.0127],
  FUKUSHIMA: [37.754, 140.459],
  SENDAI: [38.2602, 140.8824],
  MORIOKA: [39.7016, 141.1364],
};

function enrichSharedShinkansenLines(lines: NationwideRailLine[]): NationwideRailLine[] {
  const byName = new Map<string, NationwideRailLine>(lines.map((l) => [l.n, l]));
  const tohoku = byName.get('東北新幹線');
  const joetsu = byName.get('上越新幹線');
  const hokuriku = byName.get('北陸新幹線');
  const yamagata = byName.get('山形新幹線');
  const akita = byName.get('秋田新幹線');

  if (!tohoku) return lines;
  const { TOKYO, OMIYA, TAKASAKI, FUKUSHIMA, SENDAI, MORIOKA } = SHARED_SHINKANSEN_ANCHORS;
  const tokyoToOmiya = sliceLineBetween(tohoku, TOKYO, OMIYA);
  const omiyaToTakasaki = joetsu ? sliceLineBetween(joetsu, OMIYA, TAKASAKI) : [];
  const tokyoToFukushima = sliceLineBetween(tohoku, TOKYO, FUKUSHIMA);
  const tokyoToSendai = sliceLineBetween(tohoku, TOKYO, SENDAI);
  const sendaiToMorioka = sliceLineBetween(tohoku, SENDAI, MORIOKA);

  // 1. 北陸新幹線: Tokyo -> Omiya (Tohoku) + Omiya -> Takasaki (Joetsu) + Takasaki -> Tsuruga (Hokuriku)
  if (hokuriku && tokyoToOmiya.length) {
    hokuriku.segments = [...tokyoToOmiya, ...omiyaToTakasaki, ...hokuriku.segments];
    hokuriku.bb = computeSegmentsBounds(hokuriku.segments) || hokuriku.bb;
    hokuriku.km = 575.5;
    hokuriku.st = 24;
  }

  // 2. 上越新幹線: Tokyo -> Omiya (Tohoku) + Omiya -> Niigata (Joetsu)
  if (joetsu && tokyoToOmiya.length) {
    joetsu.segments = [...tokyoToOmiya, ...joetsu.segments];
    joetsu.bb = computeSegmentsBounds(joetsu.segments) || joetsu.bb;
    joetsu.km = 303.6;
  }

  // 3. 山形新幹線: Tokyo -> Fukushima (Tohoku) + Fukushima -> Shinjo (Yamagata)
  if (yamagata && tokyoToFukushima.length) {
    yamagata.segments = [...tokyoToFukushima, ...yamagata.segments];
    yamagata.bb = computeSegmentsBounds(yamagata.segments) || yamagata.bb;
    yamagata.km = 421.4;
  }

  // 4. 秋田新幹線: Tokyo -> Sendai -> Morioka (Tohoku) + Morioka -> Akita (Akita)
  if (akita && tokyoToSendai.length) {
    akita.segments = [...tokyoToSendai, ...sendaiToMorioka, ...akita.segments];
    akita.bb = computeSegmentsBounds(akita.segments) || akita.bb;
    akita.km = 662.6;
  }

  return lines;
}

export function loadNationwideRailways(): Promise<NationwideRailwaysDataset> {
  if (!cachedRailwaysPromise) {
    cachedRailwaysPromise = import('../data/nationwide/jp-all-railways.json')
      .then((mod) => (mod.default || mod) as unknown as RawNationwideRailwaysJson)
      .then((raw) => {
        const lines: NationwideRailLine[] = (raw.lines || [])
          .filter((ln) => ln && ln.c !== 'cable_ropeway' && !AMUSEMENT_RE.test(ln.n || ''))
          .map((ln) => {
            const catGroup = normalizeRailCategory(ln.c);
            const color = resolveOfficialRailColor(ln.n, ln.o, catGroup, ln.col);
            const segments = Array.isArray(ln.p) ? ln.p.map((p) => decodePolyline5(p)) : [];
            return {
              id: ln.id,
              n: ln.n || '',
              o: ln.o || '',
              c: ln.c || '',
              catGroup,
              color,
              st: Number(ln.st) || 0,
              km: Number(ln.km) || 0,
              bb: ln.bb || null,
              segments,
              searchKey: normalizeJpQuery(`${ln.n || ''} ${ln.o || ''} ${ln.c || ''}`),
            };
          });
        enrichSharedShinkansenLines(lines);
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

// Resolve real OSM railway segments for any curated Limited Express or Shinkansen train
export function resolveExpressRealSegments(
  expressTrain: ExpressTrainLike | null | undefined,
  railwaysData: NationwideRailwaysDataset | null | undefined,
): ResolvedRailSegments {
  const legs = expressTrain?.realTrackLegs;
  const allLines = railwaysData?.lines;
  if (!Array.isArray(legs) || !legs.length || !Array.isArray(allLines) || !allLines.length) {
    const fallbackSeg: LatLngTuple[] = (expressTrain?.stops || [])
      .filter(
        (s): s is ExpressTrainStopCoord & { lat: number; lng: number } =>
          Number.isFinite(s?.lat) && Number.isFinite(s?.lng),
      )
      .map((s) => [s.lat, s.lng]);
    return {
      segments: fallbackSeg.length >= 2 ? [fallbackSeg] : [],
      bb: computeSegmentsBounds(fallbackSeg.length >= 2 ? [fallbackSeg] : []),
    };
  }

  const resolvedSegments: LatLngTuple[][] = [];
  for (const leg of legs) {
    const opRe = leg.operatorPattern ? new RegExp(leg.operatorPattern) : null;
    const matchedLine = allLines.find(
      (ln) => ln.n === leg.lineName && (!opRe || opRe.test(ln.o || '')),
    );
    if (!matchedLine) continue;
    if (leg.full) {
      resolvedSegments.push(...matchedLine.segments);
    } else if (Array.isArray(leg.from) && Array.isArray(leg.to)) {
      const sliced = sliceLineBetween(matchedLine, leg.from, leg.to, leg.maxSnapKm || 9);
      resolvedSegments.push(...sliced);
    }
  }

  if (!resolvedSegments.length) {
    const fallbackSeg: LatLngTuple[] = (expressTrain?.stops || [])
      .filter(
        (s): s is ExpressTrainStopCoord & { lat: number; lng: number } =>
          Number.isFinite(s?.lat) && Number.isFinite(s?.lng),
      )
      .map((s) => [s.lat, s.lng]);
    return {
      segments: fallbackSeg.length >= 2 ? [fallbackSeg] : [],
      bb: computeSegmentsBounds(fallbackSeg.length >= 2 ? [fallbackSeg] : []),
    };
  }

  return {
    segments: resolvedSegments,
    bb: computeSegmentsBounds(resolvedSegments),
  };
}

// Shared-corridor Tokyo-origin stations for JR East Shinkansen lines
const EXTRA_SHARED_SHINKANSEN_STATIONS: Record<string, string[]> = {
  東京: ['上越新幹線', '山形新幹線', '秋田新幹線'],
  上野: ['上越新幹線', '山形新幹線', '秋田新幹線'],
  大宮: ['上越新幹線', '山形新幹線', '秋田新幹線'],
  宇都宮: ['山形新幹線', '秋田新幹線'],
  郡山: ['山形新幹線', '秋田新幹線'],
  福島: ['山形新幹線', '秋田新幹線'],
  仙台: ['秋田新幹線'],
  盛岡: ['秋田新幹線'],
};

export function loadNationwideStations(): Promise<NationwideStationsDataset> {
  if (!cachedStationsPromise) {
    cachedStationsPromise = import('../data/nationwide/jp-all-stations.json')
      .then((mod) => (mod.default || mod) as unknown as RawNationwideStationsJson)
      .then((raw) => {
        const ops = raw.o || [];
        const lineNames = raw.l || [];
        const cats = raw.c || [];
        const rawStations: NationwideStation[] = (raw.s || []).map((row, idx) => {
          const name = row[0] || '';
          const lat = Number(row[1]);
          const lng = Number(row[2]);
          // Schema: [name, lat, lng, lineIdxs (raw.l), opIdxs (raw.o), catIdx (raw.c), enName]
          const lList = (row[3] || []).map((i) => lineNames[i]).filter(Boolean);
          const opList = (row[4] || []).map((i) => ops[i]).filter(Boolean);
          const rawCat = (row[5] !== undefined ? cats[row[5]] : undefined) || 'jr';
          const enName = row[6] || '';

          // Ensure Tokyo-origin shared Shinkansen lines are indexed on shared hub stations
          const extraLines = EXTRA_SHARED_SHINKANSEN_STATIONS[name];
          if (extraLines && lList.some((ln) => /新幹線/.test(ln))) {
            extraLines.forEach((extraLn) => {
              if (!lList.includes(extraLn)) lList.push(extraLn);
            });
          }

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

        // Deduplicate OSM suffix duplicates such as "福井駅" sitting < 0.45 km from "福井"
        const byExactName = new Map<string, NationwideStation[]>();
        rawStations.forEach((st) => {
          const list = byExactName.get(st.name) || [];
          list.push(st);
          byExactName.set(st.name, list);
        });

        const stations: NationwideStation[] = [];
        for (const st of rawStations) {
          if (st.name.length > 2 && st.name.endsWith('駅')) {
            const base = st.name.slice(0, -1);
            const peers = byExactName.get(base) || [];
            const dup = peers.find((p) => haversineKm([p.lat, p.lng], [st.lat, st.lng]) < 0.45);
            if (dup) {
              st.lines.forEach((ln) => {
                if (!dup.lines.includes(ln)) dup.lines.push(ln);
              });
              st.operators.forEach((op) => {
                if (!dup.operators.includes(op)) dup.operators.push(op);
              });
              dup.operator = dup.operators.join(' / ');
              continue;
            }
          }
          stations.push(st);
        }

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
