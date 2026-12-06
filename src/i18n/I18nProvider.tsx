import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import {
  counted as countLabel,
  detectLanguage,
  formatNumber,
  LANGUAGE_NAMES,
  LOCALES,
  normalizeLanguage,
  plural as pluralMessage,
  translate,
  type Language,
  type MessageKey,
  type MessageValues,
  type PluralBase,
} from './core';
import {
  formatDate,
  formatDateTime,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatUsdt,
  formatUsdtSigned,
  parseUserNumber,
} from '../domain/format';
import { useLocalStorageState } from '../hooks/useLocalStorageState';

const LANGUAGE_STORAGE_KEY = 'recoup.language.v1';

interface I18nContextValue {
  language: Language;
  locale: string;
  languageName: string;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: MessageKey, values?: MessageValues) => string;
  plural: (base: PluralBase, count: number, values?: MessageValues) => string;
  counted: (base: PluralBase, count: number) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatUsdt: (value: number | null | undefined) => string;
  formatUsdtSigned: (value: number | null | undefined) => string;
  formatPrice: (value: number | null | undefined) => string;
  formatQuantity: (value: number | null | undefined, asset?: string) => string;
  formatPercent: (
    value: number | null | undefined,
    options?: { signed?: boolean; digits?: number },
  ) => string;
  formatDate: (value: number) => string;
  formatDateTime: (value: number) => string;
  timeAgo: (value: number | null, now?: number) => string;
  parseNumber: (value: string) => number;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useLocalStorageState<Language>(
    LANGUAGE_STORAGE_KEY,
    detectLanguage(),
    normalizeLanguage,
  );
  const locale = LOCALES[language];

  const t = useCallback(
    (key: MessageKey, values?: MessageValues) =>
      translate(language, key, values),
    [language],
  );

  const plural = useCallback(
    (base: PluralBase, count: number, values?: MessageValues) =>
      pluralMessage(language, base, count, values),
    [language],
  );

  const counted = useCallback(
    (base: PluralBase, count: number) => countLabel(language, base, count),
    [language],
  );

  const formatNumberForLanguage = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      formatNumber(language, value, options),
    [language],
  );

  const timeAgo = useCallback(
    (value: number | null, now = Date.now()) => {
      if (!value) return t('time.notYet');
      const seconds = Math.max(0, Math.round((now - value) / 1000));
      if (seconds < 15) return t('time.justNow');
      if (seconds < 60) return t('time.secondsAgo', { count: seconds });
      const minutes = Math.round(seconds / 60);
      if (minutes < 60) return t('time.minutesAgo', { count: minutes });
      const hours = Math.round(minutes / 60);
      if (hours < 24) return t('time.hoursAgo', { count: hours });
      const days = Math.round(hours / 24);
      return t('time.daysAgo', { count: days });
    },
    [t],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      locale,
      languageName: LANGUAGE_NAMES[language],
      setLanguage,
      toggleLanguage: () => setLanguage(language === 'en' ? 'uk' : 'en'),
      t,
      plural,
      counted,
      formatNumber: formatNumberForLanguage,
      formatUsdt: (amount) => formatUsdt(amount, locale),
      formatUsdtSigned: (amount) => formatUsdtSigned(amount, locale),
      formatPrice: (amount) => formatPrice(amount, locale),
      formatQuantity: (amount, asset) => formatQuantity(amount, asset, locale),
      formatPercent: (amount, options) =>
        formatPercent(amount, { ...options, locale }),
      formatDate: (timestamp) => formatDate(timestamp, locale),
      formatDateTime: (timestamp) => formatDateTime(timestamp, locale),
      timeAgo,
      parseNumber: (input) => parseUserNumber(input, locale),
    }),
    [
      language,
      locale,
      setLanguage,
      t,
      plural,
      counted,
      formatNumberForLanguage,
      timeAgo,
    ],
  );

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('meta.title');
    const description = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (description) description.content = t('meta.description');
  }, [language, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return context;
}
