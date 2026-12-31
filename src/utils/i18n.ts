import zhHK from '../locales/zhHK';
import type { LangCode, LocalizableValue } from '../types/travel';
import { applyLanguageFonts } from './fontLoader';

export const SUPPORTED_LANGS: readonly LangCode[] = ['zh-HK', 'en', 'ja', 'zh-CN', 'ko'] as const;

export const LANG_LABELS: Record<LangCode, string> = {
  'zh-HK': '繁體中文 (香港)',
  en: 'English',
  ja: '日本語',
  'zh-CN': '简体中文',
  ko: '한국어',
};

export const LANG_SHORT: Record<LangCode, string> = {
  'zh-HK': '繁',
  en: 'EN',
  ja: '日',
  'zh-CN': '简',
  ko: '한',
};

const DICTIONARIES: Partial<Record<LangCode, Record<string, string>>> = {
  'zh-HK': zhHK,
};

const IN_FLIGHT_LOADS: Partial<Record<LangCode, Promise<Record<string, string>>>> = {};
const listeners = new Set<() => void>();

function notifyLocaleLoaded(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore individual subscriber errors
    }
  }
}

export function subscribeLocaleLoaded(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isLocaleLoaded(lang: string): boolean {
  const normalized = normalizeLang(lang);
  return Boolean(DICTIONARIES[normalized]);
}

async function importLocaleDictionary(lang: LangCode): Promise<Record<string, string>> {
  switch (lang) {
    case 'en': {
      const mod = await import('../locales/en');
      return mod.default;
    }
    case 'ja': {
      const mod = await import('../locales/ja');
      return mod.default;
    }
    case 'zh-CN': {
      const mod = await import('../locales/zhCN');
      return mod.default;
    }
    case 'ko': {
      const mod = await import('../locales/ko');
      return mod.default;
    }
    case 'zh-HK':
    default:
      return zhHK;
  }
}

/**
 * Lazily loads non-default locale dictionaries on demand so Vite code-splits them out of the main bundle.
 */
export async function ensureLocaleLoaded(lang: string): Promise<Record<string, string>> {
  const normalized = normalizeLang(lang);
  const existing = DICTIONARIES[normalized];
  if (existing) return existing;

  const inflight = IN_FLIGHT_LOADS[normalized];
  if (inflight) return inflight;

  const promise = importLocaleDictionary(normalized)
    .then((dict) => {
      DICTIONARIES[normalized] = dict;
      delete IN_FLIGHT_LOADS[normalized];
      notifyLocaleLoaded();
      return dict;
    })
    .catch((err) => {
      delete IN_FLIGHT_LOADS[normalized];
      throw err;
    });

  IN_FLIGHT_LOADS[normalized] = promise;
  return promise;
}

export function normalizeLang(lang: unknown): LangCode {
  if (typeof lang === 'string' && (SUPPORTED_LANGS as readonly string[]).includes(lang)) {
    return lang as LangCode;
  }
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

export function applyDocumentLang(lang: string): LangCode {
  const normalized = normalizeLang(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalized;
  }
  applyLanguageFonts(normalized);
  if (!DICTIONARIES[normalized]) {
    void ensureLocaleLoaded(normalized);
  }
  return normalized;
}

export function t(
  lang: string,
  key: string,
  vars: Record<string, string | number | null | undefined> = {},
): string {
  const normalized = normalizeLang(lang);
  const dict = DICTIONARIES[normalized];
  if (!dict && normalized !== 'zh-HK') {
    // Trigger background lazy load if called before ensureLocaleLoaded resolves
    void ensureLocaleLoaded(normalized);
  }
  const activeDict = dict || zhHK;
  const rawTemplate: unknown = activeDict[key] ?? zhHK[key] ?? DICTIONARIES.en?.[key] ?? key;
  if (typeof rawTemplate !== 'string') return String(rawTemplate);
  let result = rawTemplate;
  for (const [k, v] of Object.entries(vars)) {
    result = result.replaceAll(`{${k}}`, v == null ? '' : String(v));
  }
  return result;
}

export function pickLocalized(value: LocalizableValue, lang: string): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  const normalized = normalizeLang(lang);
  return (
    value[normalized] ??
    value['zh-HK'] ??
    value.en ??
    value.ja ??
    value['zh-CN'] ??
    value.ko ??
    ''
  );
}
