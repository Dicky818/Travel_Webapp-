import { getCachedOcr, putCachedOcr } from '../utils/db';

export type ReceiptExpenseCategory = 'food' | 'shopping' | 'transport' | 'hotel' | 'ticket';

export interface ParseReceiptOptions {
  tripStartDate?: string;
  daysCount?: number;
  defaultCurrency?: string;
}

export interface ParsedReceiptData {
  merchant: string;
  amount: number | null;
  currency: string;
  category: string;
  dateIso: string | null;
  day: number | null;
  taxFree: boolean;
  [key: string]: unknown;
}

export interface PreprocessedReceiptImage {
  ocrBlob: Blob;
  thumbDataUrl: string;
  hashKey: string;
}

export interface ReceiptOcrProgress {
  status: string;
  progress: number;
}

export interface ScanReceiptOptions extends ParseReceiptOptions {
  onProgress?: (progress: ReceiptOcrProgress) => void;
}

export interface ScanReceiptResult {
  parsed: ParsedReceiptData;
  rawText: string;
  thumbDataUrl: string;
  fromCache: boolean;
}

interface MerchantPattern {
  regex: RegExp;
  name: string;
  category: ReceiptExpenseCategory;
}

interface CachedOcrEntry {
  parsed?: ParsedReceiptData;
  rawText?: string;
}

const MERCHANT_PATTERNS: MerchantPattern[] = [
  { regex: /7-?eleven|seven-?eleven|セブン[-・\s]?イレブン/i, name: '7-Eleven', category: 'food' },
  { regex: /family\s?mart|ファミリーマート|ファミマ/i, name: 'FamilyMart', category: 'food' },
  { regex: /lawson|ローソン/i, name: 'Lawson', category: 'food' },
  { regex: /don\s?quijote|ドン[・\s]?キホーテ|驚安/i, name: 'Don Quijote', category: 'shopping' },
  { regex: /matsumoto\s?kiyoshi|マツモトキヨシ|マツキヨ/i, name: 'Matsumoto Kiyoshi', category: 'shopping' },
  { regex: /welcia|ウエルシア/i, name: 'Welcia', category: 'shopping' },
  { regex: /daikoku|ダイコクドラッグ/i, name: 'Daikoku Drug', category: 'shopping' },
  { regex: /tsuruha|ツルハ/i, name: 'Tsuruha Drug', category: 'shopping' },
  { regex: /starbucks|スターバックス/i, name: 'Starbucks', category: 'food' },
  { regex: /uniqlo|ユニクロ/i, name: 'Uniqlo', category: 'shopping' },
  { regex: /gu\s*(?:store|japan)?|ジーユー/i, name: 'GU', category: 'shopping' },
  { regex: /bic\s?camera|ビックカメラ/i, name: 'Bic Camera', category: 'shopping' },
  { regex: /yodobashi|ヨドバシ/i, name: 'Yodobashi Camera', category: 'shopping' },
  { regex: /muji|無印良品/i, name: 'MUJI', category: 'shopping' },
  { regex: /daiso|ダイソー/i, name: 'Daiso', category: 'shopping' },
  { regex: /ichiran|一蘭/i, name: 'Ichiran', category: 'food' },
  { regex: /yoshinoya|吉野家/i, name: 'Yoshinoya', category: 'food' },
  { regex: /matsuya|松屋/i, name: 'Matsuya', category: 'food' },
  { regex: /sukiya|すき家/i, name: 'Sukiya', category: 'food' },
  { regex: /sushiro|スシロー/i, name: 'Sushiro', category: 'food' },
  { regex: /kura\s?sushi|くら寿司/i, name: 'Kura Sushi', category: 'food' },
  { regex: /saizeriya|サイゼリヤ/i, name: 'Saizeriya', category: 'food' },
  {
    regex: /jr\s?(?:east|west|central|kyushu|hokkaido)|みどりの窓口|suica|pasmo|icoca/i,
    name: 'JR / Transit',
    category: 'transport',
  },
];

const IGNORE_AMOUNT_LINE = /お釣|おつり|釣銭|CHANGE|返金/i;
const TENDERED_LINE = /預り|お預り|お預かり|預かり|TENDERED|CASH\s+RECEIVED/i;
const TOTAL_PRIORITY_RULES: RegExp[] = [
  /総合計|お買上計|お会計|ご請求額?|合計金額|合\s*計|GRAND\s*TOTAL|TOTAL\s*DUE|AMOUNT\s*DUE/i,
  /\bTOTAL\b|税込合計|お支払(?:い)?金額?/i,
  /税込|小\s*計|SUB\s*TOTAL/i,
];

function extractNumericAmountsFromLine(line: string): number[] {
  const cleaned = line.replace(/[¥￥]/g, ' ¥ ').replace(/,/g, '');
  const matches: number[] = [];
  const regex = /(?:¥\s*)?(\d{2,6})(?:\s*円|\b)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(cleaned)) !== null) {
    const val = Number(m[1]);
    if (Number.isFinite(val) && val >= 10 && val <= 999999) {
      // Skip likely years/timestamps/phone fragments
      const surrounding = cleaned.slice(Math.max(0, m.index - 2), m.index + m[0].length + 2);
      if (/[/-]\d{2,4}|\d{2,4}[/-]|\d{2}:\d{2}/.test(surrounding)) continue;
      if (val >= 2015 && val <= 2035 && /(年|\/|-)/.test(cleaned)) continue;
      matches.push(val);
    }
  }
  return matches;
}

function guessCategoryFromText(text: string): ReceiptExpenseCategory {
  const lower = String(text || '').toLowerCase();
  if (/ホテル|hotel|旅館|inn|宿泊|check[\s-]?in/.test(lower)) return 'hotel';
  if (/入場|チケット|ticket|美術館|博物館|展望|tower|disney|usj|神社|寺/.test(lower)) return 'ticket';
  if (/jr|鉄道|電車|新幹線|地下鉄|メトロ|バス|タクシー|taxi|運賃|suica|pasmo|icoca/.test(lower)) return 'transport';
  if (/ラーメン|寿司|カフェ|喫茶|弁当|定食|珈琲|coffee|cafe|restaurant|食堂|居酒屋|焼肉|パン|麺|食品|飲食/.test(lower)) {
    return 'food';
  }
  if (/免税|tax\s*free|ドラッグ|薬|衣料|百貨|shop|store|購入|買上|商品/.test(lower)) return 'shopping';
  return 'food';
}

function computeTripDayFromDate(
  dateIso: string | null | undefined,
  tripStartDate: string | undefined,
  daysCount: number | undefined,
): number | null {
  if (!dateIso || !tripStartDate) return null;
  const parsed = new Date(`${dateIso}T00:00:00Z`);
  const start = new Date(`${tripStartDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || Number.isNaN(start.getTime())) return null;
  const diffDays = Math.round((parsed.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  const maxDays = Math.max(1, Number(daysCount) || 1);
  if (diffDays >= 0 && diffDays < maxDays) {
    return diffDays + 1;
  }
  return null;
}

function isBoilerplateLine(line: string): boolean {
  const s = line.trim();
  if (s.length < 2 || s.length > 36) return true;
  if (/^(tel|fax|電話|住所|領収書|レシート|receipt|no\.?|登録番号|t\d{10,}|20\d{2}[/-])/i.test(s)) return true;
  if (/^[\d\s\-:/().,#*]+$/.test(s)) return true;
  if (/^\d{2,4}-\d{2,4}-\d{3,4}$/.test(s)) return true;
  if (/ありがとうございます|welcome|thank\s+you/i.test(s)) return true;
  return false;
}

/**
 * Pure parser for Japanese/English receipt OCR text. Safe to execute in Node or Browser.
 */
export function parseReceiptText(
  rawText: string | null | undefined,
  { tripStartDate = '', daysCount = 1, defaultCurrency = 'JPY' }: ParseReceiptOptions = {},
): ParsedReceiptData {
  const text = String(rawText || '');
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // 1. Amount extraction with keyword priority & change-line exclusion
  let amount: number | null = null;
  let foundByPriority = false;
  for (const rule of TOTAL_PRIORITY_RULES) {
    for (const line of lines) {
      if (IGNORE_AMOUNT_LINE.test(line) || TENDERED_LINE.test(line)) continue;
      if (!rule.test(line)) continue;
      const nums = extractNumericAmountsFromLine(line);
      if (nums.length > 0) {
        amount = nums[nums.length - 1];
        foundByPriority = true;
        break;
      }
    }
    if (foundByPriority) break;
  }

  if (amount === null) {
    const fallbackCandidates: number[] = [];
    for (const line of lines) {
      if (IGNORE_AMOUNT_LINE.test(line) || TENDERED_LINE.test(line)) continue;
      if (/tel|fax|電話|登録|no\.|zip|〒/i.test(line)) continue;
      const nums = extractNumericAmountsFromLine(line);
      for (const n of nums) {
        if (n >= 50 && n <= 500000) fallbackCandidates.push(n);
      }
    }
    if (fallbackCandidates.length > 0) {
      amount = Math.max(...fallbackCandidates);
    }
  }

  // 2. Merchant & category extraction
  let merchant = '';
  let category = '';
  for (const pat of MERCHANT_PATTERNS) {
    if (pat.regex.test(text)) {
      merchant = pat.name;
      category = pat.category;
      break;
    }
  }
  if (!merchant) {
    const header = lines.slice(0, 6).find((l) => !isBoilerplateLine(l));
    if (header) merchant = header.slice(0, 32);
  }
  if (!category) {
    category = guessCategoryFromText(text);
  }

  // 3. Date extraction (YYYY/MM/DD, YYYY-MM-DD, YYYY年M月D日)
  let dateIso: string | null = null;
  const dateMatch = text.match(/(20\d{2})\s*[/\-年.]\s*(\d{1,2})\s*[/\-月.]\s*(\d{1,2})\s*日?/);
  if (dateMatch) {
    const y = Number(dateMatch[1]);
    const mo = Number(dateMatch[2]);
    const d = Number(dateMatch[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      dateIso = `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const day = computeTripDayFromDate(dateIso, tripStartDate, daysCount);

  // 4. Tax-free & currency detection
  const taxFree = /免税|tax[\s-]?free|duty[\s-]?free/i.test(text);
  const currency = /[¥￥]|円|\bJPY\b/i.test(text) ? 'JPY' : defaultCurrency || 'JPY';

  return {
    merchant,
    amount,
    currency,
    category,
    dateIso,
    day,
    taxFree,
  };
}

async function computeFileHashKey(file: File): Promise<string> {
  try {
    const buf = await file.arrayBuffer();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const arr = Array.from(new Uint8Array(digest));
      return `ocr_${arr.slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    }
  } catch {
    // Fallback below
  }
  return `ocr_${file.name}_${file.size}_${file.lastModified || 0}`;
}

export async function preprocessReceiptImage(file: File): Promise<PreprocessedReceiptImage> {
  const hashKey = await computeFileHashKey(file);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load receipt image'));
      el.src = objectUrl;
    });

    // OCR canvas: cap width at 1600px, grayscale + gentle contrast boost
    const maxOcrW = 1600;
    const ocrScale = img.naturalWidth > maxOcrW ? maxOcrW / img.naturalWidth : 1;
    const ocrW = Math.max(1, Math.round(img.naturalWidth * ocrScale));
    const ocrH = Math.max(1, Math.round(img.naturalHeight * ocrScale));

    const ocrCanvas = document.createElement('canvas');
    ocrCanvas.width = ocrW;
    ocrCanvas.height = ocrH;
    const octx = ocrCanvas.getContext('2d', { willReadFrequently: true });
    if (!octx) {
      throw new Error('Canvas 2D context unavailable');
    }
    octx.drawImage(img, 0, 0, ocrW, ocrH);

    const imageData = octx.getImageData(0, 0, ocrW, ocrH);
    const d = imageData.data;
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Contrast stretch around midpoint to sharpen faded thermal receipts
      const boosted = Math.max(0, Math.min(255, (gray - 128) * 1.45 + 132));
      d[i] = boosted;
      d[i + 1] = boosted;
      d[i + 2] = boosted;
    }
    octx.putImageData(imageData, 0, 0);

    const ocrBlob = await new Promise<Blob>((resolve) =>
      ocrCanvas.toBlob((b) => resolve(b || file), 'image/jpeg', 0.9),
    );

    // Thumbnail canvas: cap width at 480px for compact IndexedDB storage
    const maxThumbW = 480;
    const thumbScale = img.naturalWidth > maxThumbW ? maxThumbW / img.naturalWidth : 1;
    const thumbW = Math.max(1, Math.round(img.naturalWidth * thumbScale));
    const thumbH = Math.max(1, Math.round(img.naturalHeight * thumbScale));

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = thumbW;
    thumbCanvas.height = thumbH;
    const tctx = thumbCanvas.getContext('2d');
    if (!tctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    tctx.drawImage(img, 0, 0, thumbW, thumbH);
    const thumbDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

    return { ocrBlob, thumbDataUrl, hashKey };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function scanReceiptImage(
  file: File,
  { tripStartDate = '', daysCount = 1, defaultCurrency = 'JPY', onProgress }: ScanReceiptOptions = {},
): Promise<ScanReceiptResult> {
  const { ocrBlob, thumbDataUrl, hashKey } = await preprocessReceiptImage(file);

  const cached = (await getCachedOcr(hashKey)) as CachedOcrEntry | null;
  if (cached?.parsed) {
    return {
      parsed: {
        ...cached.parsed,
        day: computeTripDayFromDate(cached.parsed.dateIso, tripStartDate, daysCount) ?? cached.parsed.day,
      },
      rawText: cached.rawText || '',
      thumbDataUrl,
      fromCache: true,
    };
  }

  onProgress?.({ status: 'loading', progress: 0.05 });
  const Tesseract = await import('tesseract.js');
  const recognizeFn = Tesseract.recognize || Tesseract.default?.recognize;
  if (typeof recognizeFn !== 'function') {
    throw new Error('tesseract.js recognize unavailable');
  }

  const result = await recognizeFn(ocrBlob, 'jpn+eng', {
    logger: (m) => {
      if (m && typeof onProgress === 'function') {
        onProgress({
          status: m.status || 'recognizing',
          progress: typeof m.progress === 'number' ? m.progress : 0,
        });
      }
    },
  });

  const rawText = result?.data?.text || '';
  const parsed = parseReceiptText(rawText, { tripStartDate, daysCount, defaultCurrency });
  await putCachedOcr(hashKey, parsed, rawText);

  return { parsed, rawText, thumbDataUrl, fromCache: false };
}
