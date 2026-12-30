import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  getLocale,
  matchBrowserLocale,
  resolveLocaleSelection,
  setLocale,
  t,
  tPlain,
  type Locale,
} from '../src/i18n';
import { en, type MessageKey } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { uk } from '../src/i18n/uk';
import { es } from '../src/i18n/es';
import { ja } from '../src/i18n/ja';
import { it as itDictionary } from '../src/i18n/it';
import { zh } from '../src/i18n/zh';
import { ko } from '../src/i18n/ko';
import { pt } from '../src/i18n/pt';
import { de } from '../src/i18n/de';
import { fa } from '../src/i18n/fa';

const translations: Record<Exclude<Locale, 'en'>, Record<MessageKey, string>> = {
  fr,
  uk,
  es,
  ja,
  it: itDictionary,
  zh,
  ko,
  pt,
  de,
  fa,
};

const getPlaceholders = (text: string): string[] =>
  [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

describe('translation (i18n) placeholders', () => {
  it('keeps placeholders consistent across all translations', () => {
    for (const [locale, dictionary] of Object.entries(translations)) {
      for (const key of Object.keys(en) as MessageKey[]) {
        expect(getPlaceholders(dictionary[key]), `${locale}.${key}`).toEqual(getPlaceholders(en[key]));
      }
    }
  });
});

describe('browser language selection', () => {
  it('uses the first supported language and matches regional tags', () => {
    expect(matchBrowserLocale(['ru-RU', 'fr-CA', 'en-US'])).toBe('fr');
  });

  it('falls back to English without a notice when no language is supported', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['ru-RU', 'tr-TR'])).toEqual({
      locale: 'en',
      preference: 'auto',
      notify: false,
    });
  });

  it('announces an automatically selected non-English language', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['fr-FR'])).toEqual({
      locale: 'fr',
      preference: 'auto',
      notify: true,
    });
  });

  it('preserves a manually selected language', () => {
    expect(resolveLocaleSelection('en', 'manual', ['fr-FR'])).toEqual({
      locale: 'en',
      preference: 'manual',
      notify: false,
    });
  });

  it('does not repeat the notice for a saved automatic choice', () => {
    expect(resolveLocaleSelection('fr', 'auto', ['en-US'])).toEqual({
      locale: 'fr',
      preference: 'auto',
      notify: false,
    });
  });

  it('preserves a non-English choice saved by an older version', () => {
    expect(resolveLocaleSelection('fr', undefined, ['en-US'])).toEqual({
      locale: 'fr',
      preference: 'manual',
      notify: false,
    });
  });

  it('selects Ukrainian when it is the first supported browser language', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['uk-UA', 'fr-FR'])).toEqual({
      locale: 'uk',
      preference: 'auto',
      notify: true,
    });
  });

  it('selects Korean when it is the first supported browser language', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['ko-KR', 'en-US'])).toEqual({
      locale: 'ko',
      preference: 'auto',
      notify: true,
    });
  });

  it('selects Portuguese when it is the first supported browser language', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['pt-BR', 'en-US'])).toEqual({
      locale: 'pt',
      preference: 'auto',
      notify: true,
    });
  });

  it('selects German when it is the first supported browser language', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['de-DE', 'en-US'])).toEqual({
      locale: 'de',
      preference: 'auto',
      notify: true,
    });
  });

  it('selects Persian when it is the first supported browser language', () => {
    expect(resolveLocaleSelection(undefined, undefined, ['fa-IR', 'en-US'])).toEqual({
      locale: 'fa',
      preference: 'auto',
      notify: true,
    });
  });
});

describe('t() bidi isolates (RTL prototype)', () => {
  const FSI = '\u2068';
  const PDI = '\u2069';

  let previous: Locale;

  beforeEach(() => {
    previous = getLocale();
  });

  afterEach(() => setLocale(previous, 'manual'));

  it('wraps every interpolated value in FSI…PDI for the Persian locale', () => {
    setLocale('fa', 'manual');
    expect(t('default.copyOf', { name: 'sketch.baipix' })).toBe(`کپی ${FSI}sketch.baipix${PDI}`);
    expect(t('timeline.frame', { n: 3, ms: 250 })).toBe(`فریم ${FSI}3${PDI}، ${FSI}250${PDI} میلی‌ثانیه`);
  });

  it('keeps the missing-placeholder fallback inside the isolate', () => {
    setLocale('fa', 'manual');
    expect(t('default.copyOf', {})).toBe(`کپی ${FSI}{name}${PDI}`);
  });

  it('adds no isolates for left-to-right locales', () => {
    setLocale('en', 'manual');
    expect(t('default.copyOf', { name: 'sketch.baipix' })).toBe('sketch.baipix copy');

    setLocale('de', 'manual');
    expect(t('default.copyOf', { name: 'sketch.baipix' })).toBe('sketch.baipix Kopie');
  });

  it('returns templates without placeholders untouched, even for Persian', () => {
    setLocale('fa', 'manual');
    expect(t('common.cancel')).toBe('انصراف');
    expect(t('menu.open')).toBe('باز کردن فایل .baipix…');
  });

  it('tPlain() never emits isolates, even for Persian', () => {
    setLocale('fa', 'manual');
    expect(tPlain('default.layer', { n: 2 })).toBe('لایه 2');
    expect(tPlain('default.copyOf', { name: 'sketch.baipix' })).toBe('کپی sketch.baipix');
    expect(tPlain('timeline.frame', { n: 3, ms: 250 })).toBe('فریم 3، 250 میلی‌ثانیه');

    setLocale('en', 'manual');
    expect(tPlain('default.copyOf', { name: 'sketch.baipix' })).toBe('sketch.baipix copy');
  });

  it('default layer names in fa contain no U+2068/U+2069', () => {
    setLocale('fa', 'manual');
    for (const key of [
      'default.layer',
      'default.group',
      'default.board',
      'default.myPalette',
      'default.brush',
      'default.librarySprite',
      'default.libraryTile',
      'default.libraryComponent',
    ] as const) {
      expect(tPlain(key, { n: 2 })).not.toMatch(/[\u2068\u2069]/);
    }
  });

  it('a copy of a copy adds no further marks (fa)', () => {
    setLocale('fa', 'manual');
    const name = tPlain('default.copyOf', { name: 'sketch.baipix' });
    expect(tPlain('default.copyOf', { name })).not.toMatch(/[\u2068\u2069]/);
  });
});
