import en from '../src/locales/en.js';
import ja from '../src/locales/ja.js';
import ko from '../src/locales/ko.js';
import zhCN from '../src/locales/zhCN.js';
import zhHK from '../src/locales/zhHK.js';

const baseKeys = Object.keys(zhHK).sort();
const targets = { en, ja, 'zh-CN': zhCN, ko };

let hasError = false;

for (const [code, dict] of Object.entries(targets)) {
  const keys = Object.keys(dict).sort();
  const missing = baseKeys.filter((k) => !(k in dict));
  const extra = keys.filter((k) => !(k in zhHK));
  const empty = keys.filter((k) => typeof dict[k] !== 'string' || dict[k].trim() === '');

  if (missing.length || extra.length || empty.length) {
    hasError = true;
    console.error(`[i18n] Parity issue in ${code}:`);
    if (missing.length) console.error('  Missing keys:', missing);
    if (extra.length) console.error('  Extra keys:', extra);
    if (empty.length) console.error('  Empty values:', empty);
  }
}

if (hasError) {
  process.exit(1);
}

console.log(`i18n parity check passed: ${baseKeys.length} keys across 5 locales (zh-HK, en, ja, zh-CN, ko).`);
