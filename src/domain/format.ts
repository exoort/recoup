const EN_US = 'en-US';

const moneyFormatters = new Map<string, Intl.NumberFormat>();
const dateFormatters = new Map<string, Intl.DateTimeFormat>();
const numberFormatters = new Map<string, Intl.NumberFormat>();

function moneyFormatter(locale: string): Intl.NumberFormat {
  let formatter = moneyFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(locale, formatter);
  }
  return formatter;
}

function dateFormatterFor(locale: string): Intl.DateTimeFormat {
  const key = `${locale}|date`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    dateFormatters.set(key, formatter);
  }
  return formatter;
}

function dateTimeFormatterFor(locale: string): Intl.DateTimeFormat {
  const key = `${locale}|datetime`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    });
    dateFormatters.set(key, formatter);
  }
  return formatter;
}

function numberFormatter(
  locale: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormatters.set(key, formatter);
  }
  return formatter;
}

export function formatUsdt(
  value: number | null | undefined,
  locale = EN_US,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return moneyFormatter(locale).format(value);
}

export function formatUsdtSigned(
  value: number | null | undefined,
  locale = EN_US,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${moneyFormatter(locale).format(Math.abs(value))}`;
}

export function formatPrice(
  value: number | null | undefined,
  locale = EN_US,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const absolute = Math.abs(value);
  let maximumFractionDigits = 2;
  if (absolute > 0 && absolute < 0.01) maximumFractionDigits = 8;
  else if (absolute > 0 && absolute < 1) maximumFractionDigits = 6;
  else if (absolute < 1000) maximumFractionDigits = 4;

  return numberFormatter(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);
}

export function formatQuantity(
  value: number | null | undefined,
  asset?: string,
  locale = EN_US,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const absolute = Math.abs(value);
  let maximumFractionDigits = 8;
  if (absolute >= 1000) maximumFractionDigits = 2;
  else if (absolute >= 1) maximumFractionDigits = 5;
  else if (absolute >= 0.01) maximumFractionDigits = 6;

  const formatted = numberFormatter(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value);

  return asset ? `${formatted} ${asset}` : formatted;
}

export function formatPercent(
  value: number | null | undefined,
  options: { signed?: boolean; digits?: number; locale?: string } = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const digits = options.digits ?? 2;
  const formatted = numberFormatter(options.locale ?? EN_US, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(Math.abs(value));
  const sign = options.signed === false ? '' : value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${formatted}%`;
}

export function formatDate(value: number, locale = EN_US): string {
  if (!Number.isFinite(value)) return '—';
  return dateFormatterFor(locale).format(new Date(value));
}

export function formatDateTime(value: number, locale = EN_US): string {
  if (!Number.isFinite(value)) return '—';
  return `${dateTimeFormatterFor(locale).format(new Date(value))} UTC`;
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function parseUserNumber(value: string, locale = EN_US): number {
  let cleaned = value.replace(/[\s\u00a0\u202f']/g, '').trim();
  if (!cleaned) return 0;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    cleaned = locale.toLowerCase().startsWith('uk')
      ? cleaned.replace(',', '.')
      : cleaned.replace(/,/g, '');
  }

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}
