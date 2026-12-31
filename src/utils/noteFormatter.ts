export const QUICK_NOTE_EMOJIS: readonly string[] = ['📸', '⏰', '🎫', '🍽️', '🚃', '🚗', '📍', '💡'];

export interface NoteTextPart {
  type: 'url' | 'text';
  value: string;
}

export interface FormattedNoteLine {
  raw: string;
  emoji: string;
  text: string;
  parts: NoteTextPart[];
}

const STARTS_WITH_EMOJI_RE = /^(?:\p{Extended_Pictographic}|[\u2600-\u27BF])/u;
const URL_SPLIT_RE = /(https?:\/\/[^\s]+)/gi;
const URL_EXACT_RE = /^https?:\/\/[^\s]+$/i;

// Section labels commonly appearing after `。` or `|` in imported trip notes
const SECTION_LABEL_SPLIT_RE =
  /。\s*(?=(?:食甚麼|必吃|必點|買甚麼|逛甚麼|看甚麼|玩甚麼|預算|費用|門票|參拜費|參考|評分|地址|位置|交通|開放時間|營業時間|時間|預約|貼士|注意|備註|泊車|停車|Tabelog|Google|URL|Link|官網|網址|http))/gi;

function splitPipeOutsideParens(line: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let buf = '';
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '(' || ch === '（') {
      depth += 1;
      buf += ch;
    } else if (ch === ')' || ch === '）') {
      if (depth > 0) depth -= 1;
      buf += ch;
    } else if (ch === '|' && depth === 0) {
      if (buf.trim()) parts.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function classifyNoteEmoji(line: string): string {
  if (/^https?:\/\//i.test(line)) return '🔗';
  if (/^(?:tabelog|google\s*maps?|url|link|官網|網址)\b/i.test(line) && /https?:\/\//i.test(line)) {
    return '🔗';
  }
  if (/^(?:參考|評分|google\s*\d|tabelog\s*\d)/i.test(line)) return '⭐';
  if (/^(?:食甚麼|必吃|必點|美食|餐廳)\s*[:：]/i.test(line)) return '🍽️';
  if (/^(?:預算|費用|門票|參拜費|入場費|預約)\s*[:：]/i.test(line)) return '🎫';
  if (/^(?:買甚麼|逛甚麼)\s*[:：]/i.test(line)) return '🛍️';
  if (/^(?:看甚麼|玩甚麼|必拍)\s*[:：]/i.test(line)) return '📸';
  if (/^(?:地址|位置)\s*[:：]/i.test(line)) return '📍';
  if (/^(?:交通)\s*[:：]/i.test(line)) return '🚃';
  if (/^(?:泊車|停車)\s*[:：]/i.test(line)) return '🚗';
  if (/^(?:注意|貼士|備註)\s*[:：]/i.test(line)) return '💡';
  if (/(\d{1,2}[:：]\d{2}|開放|營業|時間|last\s*entry|最晚|入場|日落|清晨|傍晚|提早|停留)/i.test(line)) {
    return '⏰';
  }
  if (
    /(門票|參拜費|入場費|費用|預算|預約|預訂|購票|一日券|免稅|yen|¥|jpy|hkd|ticket|pass|suica|icoca|booking)/i.test(
      line,
    )
  ) {
    return '🎫';
  }
  if (
    /(必拍|拍照|攝影|打卡|景色|展望|夜景|富士山|剪影|日落|平交道|紅門|鳥居|花海|雪景|點燈|photo|view|sunset)/i.test(
      line,
    )
  ) {
    return '📸';
  }
  if (
    /(食甚麼|美食|餐廳|必吃|必點|拉麵|抹茶|雪糕|海鮮|壽司|燒肉|咖啡|甜點|仙貝|丼|午餐|晚餐|早餐|居酒屋|刺身|豚丼|food|cafe|ramen)/i.test(
      line,
    )
  ) {
    return '🍽️';
  }
  if (
    /(jr|新幹線|地鐵|電車|江之電|skyliner|haruka|車站|駅|月台|轉乘|巴士|輕軌|纜車|接駁車|train|rail|bus)/i.test(
      line,
    )
  ) {
    return '🚃';
  }
  if (/(自駕|租車|停車|泊車|自動車道|還車|加油|雪胎|4wd|parking|drive|mapcode)/i.test(line)) {
    return '🚗';
  }
  if (/(地址|位置|出口|步行|街|通|公園|神社|寺|市場|address|exit)/i.test(line)) {
    return '📍';
  }
  if (/(注意|貼士|提醒|確認|檢查|勿|小心|備妥|僅收)/i.test(line)) {
    return '💡';
  }
  return '📝';
}

function splitUrlParts(text: string): NoteTextPart[] {
  const chunks = text.split(URL_SPLIT_RE).filter(Boolean);
  return chunks.map((chunk) =>
    URL_EXACT_RE.test(chunk) ? { type: 'url', value: chunk } : { type: 'text', value: chunk },
  );
}

/**
 * Splits raw itinerary notes into clean, readable segments:
 * - Breaks on `\n`
 * - Breaks on unspaced or spaced `|` OUTSIDE parentheses (keeps `(交通 15分鐘|停留 2小時)` together)
 * - Breaks on `。` right before section labels (`食甚麼:`, `預算:`, `參考:`, `Tabelog:`, URLs, etc.)
 * - Separates inline labeled URLs (`Tabelog:https://...`) onto their own line when preceding text is long
 */
export function splitNoteSegments(rawText: string | null | undefined = ''): string[] {
  if (!rawText || typeof rawText !== 'string') return [];
  const normalized = rawText.replace(/\r\n/g, '\n');
  const out: string[] = [];

  for (const rawLine of normalized.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    for (const pipePart of splitPipeOutsideParens(trimmed)) {
      const sentenceParts = pipePart
        .split(SECTION_LABEL_SPLIT_RE)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const seg of sentenceParts) {
        out.push(seg);
      }
    }
  }
  return out;
}

/**
 * Converts a packed single-line note into clean multi-line `\n`-separated text with semantic emojis.
 * Useful when importing external trip JSONs so both the timeline card and StopEditorModal textarea
 * show structured paragraphs immediately.
 */
export function formatNoteToMultilineText(rawText: string | null | undefined = ''): string {
  const segments = splitNoteSegments(rawText);
  if (!segments.length) return '';
  return segments
    .map((seg) => {
      const hasEmoji = STARTS_WITH_EMOJI_RE.test(seg);
      return hasEmoji ? seg : `${classifyNoteEmoji(seg)} ${seg}`;
    })
    .join('\n');
}

/**
 * Splits multi-line, pipe-delimited, or `。`-separated itinerary notes into structured segments
 * with automatic semantic emojis (never duplicating existing leading emojis)
 * and safe clickable URL parts.
 */
export function parseFormattedNoteLines(rawText: string | null | undefined = ''): FormattedNoteLine[] {
  const segments = splitNoteSegments(rawText);
  return segments.map((line) => {
    const hasLeadingEmoji = STARTS_WITH_EMOJI_RE.test(line);
    const emoji = hasLeadingEmoji ? '' : classifyNoteEmoji(line);
    const displayLine = hasLeadingEmoji ? line : `${emoji} ${line}`;
    return {
      raw: line,
      emoji,
      text: displayLine,
      parts: splitUrlParts(line),
    };
  });
}
