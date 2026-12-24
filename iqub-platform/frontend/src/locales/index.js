import enCommon from './en/common.json';
import amCommon from './am/common.json';
import omCommon from './om/common.json';
import { ENV } from '../config/env';

export const LOCALE_MESSAGES = {
  en: enCommon,
  am: amCommon,
  om: omCommon,
};

export function resolveLocale(lang) {
  if (lang && Object.prototype.hasOwnProperty.call(LOCALE_MESSAGES, lang)) {
    return lang;
  }
  return Object.prototype.hasOwnProperty.call(LOCALE_MESSAGES, ENV.DEFAULT_LANG)
    ? ENV.DEFAULT_LANG
    : 'en';
}

function getNestedValue(source, key) {
  const parts = key.split('.');
  let current = source;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

export function translate(key, lang = ENV.DEFAULT_LANG, fallback = '') {
  const activeLang = resolveLocale(lang);
  const localized = getNestedValue(LOCALE_MESSAGES[activeLang], key);
  if (localized !== undefined) {
    return localized;
  }

  const englishFallback = getNestedValue(LOCALE_MESSAGES.en, key);
  if (englishFallback !== undefined) {
    return englishFallback;
  }

  return fallback || key;
}
