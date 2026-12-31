import type { LangCode } from '../types/travel';

const FONT_LINK_ID = 'gtp-dynamic-fonts';

const FONT_QUERIES: Record<LangCode, string> = {
  'zh-HK':
    'family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Noto+Sans+TC:wght@400;500;600;700',
  en: 'family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700',
  ja: 'family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Noto+Sans+JP:wght@400;500;600;700',
  'zh-CN':
    'family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Noto+Sans+SC:wght@400;500;600;700',
  ko: 'family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Noto+Sans+KR:wght@400;500;600;700',
};

let lastLoadedLang: LangCode | null = null;

/**
 * Dynamically loads Inter + JetBrains Mono + ONLY the single CJK font matching the active language,
 * eliminating 4 unnecessary multi-megabyte CJK font requests on cold start.
 */
export function applyLanguageFonts(lang: LangCode): string {
  const query = FONT_QUERIES[lang] ?? FONT_QUERIES['zh-HK'];
  const href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
  if (typeof document === 'undefined' || !document.head) return href;
  if (lastLoadedLang === lang && document.getElementById(FONT_LINK_ID)) {
    return href;
  }
  lastLoadedLang = lang;
  let link = document.getElementById(FONT_LINK_ID) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
  return href;
}

export function getFontUrlForLang(lang: LangCode): string {
  const query = FONT_QUERIES[lang] ?? FONT_QUERIES['zh-HK'];
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}
