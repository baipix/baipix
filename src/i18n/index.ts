import { useSyncExternalStore } from 'react';

import { en, type MessageKey } from './en';
import { fr } from './fr';
import { uk } from './uk';
import { es } from './es';
import { ja } from './ja';
import { it } from './it';
import { zh } from './zh';
import { ko } from './ko';
import { pt } from './pt';
import { de } from './de';
import { fa } from './fa';

export type Locale = 'en' | 'fr' | 'uk' | 'es' | 'ja' | 'it' | 'zh' | 'ko' | 'pt' | 'de' | 'fa';
export type { MessageKey };

const dictionaries: Record<Locale, Record<MessageKey, string>> = {
  en,
  fr,
  uk,
  es,
  ja,
  it,
  zh,
  ko,
  pt,
  de,
  fa,
};

export const LOCALES: { id: Locale; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'fr', label: 'Français' },
  { id: 'uk', label: 'Українська' },
  { id: 'es', label: 'Español' },
  { id: 'ja', label: '日本語' },
  { id: 'it', label: 'Italiano' },
  { id: 'zh', label: '中文 (简体)' },
  { id: 'ko', label: '한국어' },
  { id: 'pt', label: 'Português (Brasil)' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fa', label: 'فارسی' },
];

// Initialized to English until workspace restoration applies the saved or detected locale.
let locale: Locale = 'en';
let localePreference: LocalePreference = 'auto';

const listeners = new Set<() => void>();

export const getLocale = (): Locale => locale;

export const getLocalePreference = (): LocalePreference => localePreference;

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export type LocalePreference = 'auto' | 'manual';

export interface LocaleSelection {
  locale: Locale;
  preference: LocalePreference;
  notify: boolean;
}

const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(dictionaries, value);

/** Returns the first supported language from the browser's ordered preferences. */
export function matchBrowserLocale(languages: readonly string[]): Locale | null {
  for (const language of languages) {
    const candidate = language.trim().toLowerCase().replace('_', '-').split('-')[0];

    if (candidate && isLocale(candidate)) return candidate;
  }

  return null;
}

/** Restores a saved choice or resolves the browser's language on first use. */
export function resolveLocaleSelection(
  savedLocale: unknown,
  savedPreference: unknown,
  languages: readonly string[],
): LocaleSelection {
  if (isLocale(savedLocale) && (savedPreference === 'manual' || savedPreference === 'auto')) {
    return {
      locale: savedLocale,
      preference: savedPreference,
      notify: false,
    };
  }

  // Older versions saved the locale but did not record how it was chosen.
  // A non-English locale therefore represents an existing user choice.
  if (isLocale(savedLocale) && savedLocale !== 'en') {
    return {
      locale: savedLocale,
      preference: 'manual',
      notify: false,
    };
  }

  const detected = matchBrowserLocale(languages);

  return {
    locale: detected ?? 'en',
    preference: 'auto',
    notify: detected !== null && detected !== 'en',
  };
}

export function setLocale(next: Locale, preference: LocalePreference = 'auto'): void {
  if (!isLocale(next)) return;
  if (next === locale && preference === localePreference) return;

  locale = next;
  localePreference = preference;

  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
  }

  listeners.forEach((listener) => listener());
}

export type Vars = Record<string, string | number>;

/** Locales rendered right-to-left. Bidi isolates apply only to these. */
const RTL_LOCALES: ReadonlySet<Locale> = new Set(['fa']);

/**
 * Unicode bidi isolates (UAX #9): FSI…PDI wraps an interpolated value as its
 * own directional run, so embedded punctuation — the leading dot of an
 * extension, the parentheses of a size — resolves inside the value instead of
 * against the surrounding RTL paragraph. FSI picks the value's direction from
 * its first strong character, so a Persian-named layer still renders RTL.
 */
const FIRST_STRONG_ISOLATE = '\u2068';
const POP_DIRECTIONAL_ISOLATE = '\u2069';

const interpolate = (template: string, vars: Vars, isolate: boolean): string =>
  template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = String(vars[name] ?? `{${name}}`);
    return isolate ? FIRST_STRONG_ISOLATE + value + POP_DIRECTIONAL_ISOLATE : value;
  });

/** Translates a key, replacing `{name}` placeholders. Falls back to English, then to the key. */
export function t(key: MessageKey, vars?: Vars): string {
  const template = dictionaries[locale][key] ?? en[key] ?? key;
  if (!vars) {
    return template;
  }
  return interpolate(template, vars, RTL_LOCALES.has(locale));
}

/**
 * Plain variant of t(): interpolated values never get bidi isolates. Use it
 * for strings that become persisted data — the default layer, group, board,
 * brush and palette names in editorLabels — so the marks never travel into
 * the saved document, the Aseprite export or the exported file names.
 */
export function tPlain(key: MessageKey, vars?: Vars): string {
  const template = dictionaries[locale][key] ?? en[key] ?? key;
  if (!vars) {
    return template;
  }
  return interpolate(template, vars, false);
}

/** Re-renders the component when the language changes. */
export function useT(): typeof t {
  useSyncExternalStore(subscribeLocale, () => locale);
  return t;
}
