import { useCallback, useState } from 'react';
import { ENV } from '../config/env';
import { resolveLocale, translate } from '../locales';
import { getStoredLocale, setStoredLocale } from '../services/storageService';

export function useLocale() {
  const [locale, setLocaleState] = useState(() =>
    resolveLocale(getStoredLocale() || ENV.DEFAULT_LANG)
  );

  const setLocale = useCallback((nextLocale) => {
    const resolved = resolveLocale(nextLocale);
    setLocaleState(resolved);
    setStoredLocale(resolved);
  }, []);

  const t = useCallback((key, fallback = '') => translate(key, locale, fallback), [locale]);

  return { locale, setLocale, t };
}
