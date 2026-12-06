import { en, type MessageKey } from './messages/en';
import { uk } from './messages/uk';

export type Language = 'en' | 'uk';

export type MessageValues = Record<string, string | number>;

export type { MessageKey };

type KeysWithOne = Extract<MessageKey, `${string}.one`>;
export type PluralBase = KeysWithOne extends `${infer Base}.one` ? Base : never;

export const LOCALES: Record<Language, string> = {
  en: 'en-US',
  uk: 'uk-UA',
};

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  uk: 'Українська',
};

const DICTIONARIES: Record<Language, Record<MessageKey, string>> = { en, uk };

export function detectLanguage(): Language {
  if (typeof navigator !== 'undefined') {
    const candidates = [navigator.language, ...(navigator.languages ?? [])];
    if (candidates.some((locale) => locale?.toLowerCase().startsWith('uk'))) {
      return 'uk';
    }
  }
  return 'en';
}

export function normalizeLanguage(value: unknown): Language {
  return value === 'uk' || value === 'en' ? value : detectLanguage();
}

export function formatNumber(
  language: Language,
  value: number,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(LOCALES[language], options).format(value);
}

function interpolate(
  template: string,
  language: Language,
  values: MessageValues,
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? formatNumber(language, value) : value;
  });
}

export function translate(
  language: Language,
  key: MessageKey,
  values: MessageValues = {},
): string {
  const dictionary = DICTIONARIES[language] ?? en;
  const template = dictionary[key] ?? en[key] ?? key;
  return interpolate(template, language, values);
}

export function plural(
  language: Language,
  base: PluralBase,
  count: number,
  values: MessageValues = {},
): string {
  const rule = new Intl.PluralRules(LOCALES[language]).select(count);
  const directKey = `${base}.${rule}` as MessageKey;
  const key = directKey in en ? directKey : (`${base}.many` as MessageKey);
  return translate(language, key, { count, ...values });
}

export function counted(
  language: Language,
  base: PluralBase,
  count: number,
): string {
  return `${formatNumber(language, count)} ${plural(language, base, count)}`;
}
