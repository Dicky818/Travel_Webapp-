import { useEffect, useState } from 'react';
import type { LangCode } from '../types/travel';
import { applyDocumentLang, ensureLocaleLoaded, subscribeLocaleLoaded } from '../utils/i18n';

/**
 * Applies `<html lang>`, dynamically injects only the single CJK font matching the active language,
 * and triggers a seamless re-render whenever a lazily imported locale dictionary finishes loading.
 */
export function useLocaleReady(lang: LangCode): number {
  const [localeTick, setLocaleTick] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeLocaleLoaded(() => {
      setLocaleTick((n) => n + 1);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const normalized = applyDocumentLang(lang);
    let active = true;
    void ensureLocaleLoaded(normalized)
      .then(() => {
        if (active) setLocaleTick((n) => n + 1);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lang]);

  return localeTick;
}
