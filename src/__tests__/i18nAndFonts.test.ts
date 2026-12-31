import { describe, expect, it } from 'vitest';
import { applyLanguageFonts, getFontUrlForLang } from '../utils/fontLoader';
import {
  SUPPORTED_LANGS,
  ensureLocaleLoaded,
  isLocaleLoaded,
  normalizeLang,
  pickLocalized,
  t,
} from '../utils/i18n';

describe('i18n & dynamic font loader', () => {
  it('normalizes language aliases safely', () => {
    expect(normalizeLang('zh-HK')).toBe('zh-HK');
    expect(normalizeLang('zh-TW')).toBe('zh-HK');
    expect(normalizeLang('zh-Hans')).toBe('zh-CN');
    expect(normalizeLang('ja-JP')).toBe('ja');
    expect(normalizeLang('ko-KR')).toBe('ko');
    expect(normalizeLang('en-US')).toBe('en');
    expect(normalizeLang('unknown')).toBe('zh-HK');
  });

  it('keeps zh-HK synchronous and lazily loads all other 4 locales with matching keys', async () => {
    expect(isLocaleLoaded('zh-HK')).toBe(true);
    expect(t('zh-HK', 'app.title')).toBe('Global Travel Pro');

    for (const code of SUPPORTED_LANGS) {
      const dict = await ensureLocaleLoaded(code);
      expect(isLocaleLoaded(code)).toBe(true);
      expect(Object.keys(dict).length).toBeGreaterThan(800);
      expect(t(code, 'app.title')).toBe('Global Travel Pro');
    }
  });

  it('interpolates template variables and resolves pickLocalized fallbacks', () => {
    expect(t('zh-HK', 'photoDiscovery.createdToast', { n: 3 })).toContain('3');
    expect(pickLocalized({ 'zh-HK': '東京', en: 'Tokyo' }, 'en')).toBe('Tokyo');
    expect(pickLocalized({ en: 'Osaka' }, 'ko')).toBe('Osaka');
    expect(pickLocalized('Plain Text', 'ja')).toBe('Plain Text');
    expect(pickLocalized(null, 'en')).toBe('');
  });

  it('injects only the single CJK font matching the active language', () => {
    const enHref = applyLanguageFonts('en');
    expect(enHref).toContain('Inter');
    expect(enHref).not.toContain('Noto+Sans+TC');
    expect(enHref).not.toContain('Noto+Sans+JP');
    expect(enHref).not.toContain('Noto+Sans+KR');
    expect(enHref).not.toContain('Noto+Sans+SC');

    const jaHref = applyLanguageFonts('ja');
    expect(jaHref).toContain('Noto+Sans+JP');
    expect(jaHref).not.toContain('Noto+Sans+TC');

    const link = document.getElementById('gtp-dynamic-fonts') as HTMLLinkElement | null;
    expect(link).not.toBeNull();
    expect(link?.href).toBe(getFontUrlForLang('ja'));
  });
});
