export const QUICK_NOTE_EMOJIS = ['📸', '⏰', '🎫', '🍽️', '🚃', '🚗', '📍', '💡'];

const STARTS_WITH_EMOJI_RE = /^(?:\p{Extended_Pictographic}|[\u2600-\u27BF])/u;
const URL_SPLIT_RE = /(https?:\/\/[^\s]+)/gi;
const URL_EXACT_RE = /^https?:\/\/[^\s]+$/i;

function classifyNoteEmoji(line) {
  if (/^https?:\/\//i.test(line)) return '🔗';
  if (/(\d{1,2}[:：]\d{2}|開放|營業|時間|last\s*entry|最晚|入場|日落|清晨|傍晚|提早)/i.test(line)) {
    return '⏰';
  }
  if (
    /(門票|參拜費|入場費|費用|預約|預訂|購票|一日券|免稅|yen|¥|jpy|hkd|ticket|pass|suica|icoca|booking)/i.test(
      line,
    )
  ) {
    return '🎫';
  }
  if (
    /(必拍|拍照|攝影|打卡|景色|展望|夜景|富士山|剪影|日落|平交道|紅門|鳥居|花海|雪景|photo|view|sunset)/i.test(
      line,
    )
  ) {
    return '📸';
  }
  if (
    /(美食|餐廳|必吃|必點|拉麵|抹茶|雪糕|海鮮|壽司|燒肉|咖啡|甜點|仙貝|丼|午餐|晚餐|早餐|food|cafe|ramen)/i.test(
      line,
    )
  ) {
    return '🍽️';
  }
  if (
    /(jr|新幹線|地鐵|電車|江之電|skyliner|haruka|車站|駅|月台|轉乘|巴士|輕軌|train|rail|bus)/i.test(
      line,
    )
  ) {
    return '🚃';
  }
  if (/(自駕|租車|停車|泊車|parking|drive|mapcode)/i.test(line)) {
    return '🚗';
  }
  if (/(地址|位置|出口|步行|街|通|公園|神社|寺|市場|address|exit)/i.test(line)) {
    return '📍';
  }
  return '📝';
}

function splitUrlParts(text) {
  const chunks = text.split(URL_SPLIT_RE).filter(Boolean);
  return chunks.map((chunk) =>
    URL_EXACT_RE.test(chunk) ? { type: 'url', value: chunk } : { type: 'text', value: chunk },
  );
}

/**
 * Splits multi-line or pipe-delimited itinerary notes into structured segments
 * with automatic semantic emojis (never duplicating existing leading emojis)
 * and safe clickable URL parts.
 */
export function parseFormattedNoteLines(rawText = '') {
  if (!rawText || typeof rawText !== 'string') return [];

  const rawLines = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n|\s+\|\s+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return rawLines.map((line) => {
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
