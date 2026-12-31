import en from '../locales/en.js';
import ja from '../locales/ja.js';
import ko from '../locales/ko.js';
import zhCN from '../locales/zhCN.js';
import zhHK from '../locales/zhHK.js';

export const SUPPORTED_LANGS = ['zh-HK', 'en', 'ja', 'zh-CN', 'ko'];

export const LANG_LABELS = {
  'zh-HK': '繁體中文',
  en: 'English',
  ja: '日本語',
  'zh-CN': '简体中文',
  ko: '한국어',
};

export const LANG_SHORT = {
  'zh-HK': '繁',
  en: 'EN',
  ja: '日',
  'zh-CN': '简',
  ko: '한',
};

const DICTIONARIES = {
  'zh-HK': zhHK,
  en,
  ja,
  'zh-CN': zhCN,
  ko,
};

export function normalizeLang(lang) {
  if (SUPPORTED_LANGS.includes(lang)) return lang;
  if (typeof lang === 'string') {
    const low = lang.toLowerCase();
    if (low.startsWith('zh-hk') || low.startsWith('zh-tw') || low === 'zh') return 'zh-HK';
    if (low.startsWith('zh-cn') || low.startsWith('zh-hans')) return 'zh-CN';
    if (low.startsWith('ja')) return 'ja';
    if (low.startsWith('ko')) return 'ko';
    if (low.startsWith('en')) return 'en';
  }
  return 'zh-HK';
}

export function applyDocumentLang(lang) {
  const L = normalizeLang(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = L;
  }
  return L;
}

export function t(lang, key, vars = {}) {
  const L = normalizeLang(lang);
  const dict = DICTIONARIES[L] || zhHK;
  let template = dict[key] ?? zhHK[key] ?? en[key] ?? key;
  if (typeof template !== 'string') return String(template);
  for (const [k, v] of Object.entries(vars)) {
    template = template.replaceAll(`{${k}}`, v ?? '');
  }
  return template;
}

export function pickLocalized(value, lang) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  const L = normalizeLang(lang);
  return value[L] ?? value['zh-HK'] ?? value.en ?? value.ja ?? value['zh-CN'] ?? value.ko ?? '';
}
