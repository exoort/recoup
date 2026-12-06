import Papa from 'papaparse';
import {
  counted,
  plural,
  translate,
  type Language,
  type MessageKey,
} from '../i18n/core';
import {
  splitSymbol,
  type CsvImportResult,
  type SupportedQuote,
  type Trade,
  type TradeSide,
} from './types';

type CsvRow = Record<string, string>;

const HEADER_ALIASES = {
  time: [
    'time',
    'dateutc',
    'date',
    'tradetime',
    'timestamp',
    'createdtime',
    'время',
    'времяutc',
    'дата',
    'датаutc',
    'час',
    'часutc',
  ],
  pair: [
    'pair',
    'symbol',
    'market',
    'tradingpair',
    'пара',
    'торговапара',
    'торговаяпара',
    'торговельнапара',
    'торгівельнапара',
  ],
  side: [
    'side',
    'orderside',
    'tradedirection',
    'direction',
    'сторона',
    'направление',
    'напрямок',
  ],
  type: ['type', 'ordertype', 'тип', 'типордера'],
  status: ['status', 'orderstatus', 'статус', 'статусордера'],
  price: [
    'avgprice',
    'averageprice',
    'средняяцена',
    'середняціна',
    'средняяценаисполнения',
    'середняцінавиконання',
    'price',
    'orderprice',
    'filledprice',
    'цена',
    'ценаордера',
    'ціна',
    'цінаордера',
  ],
  executed: [
    'executed',
    'executedamount',
    'filledamount',
    'filled',
    'filledqty',
    'исполнено',
    'выполнено',
    'виконано',
  ],
  amount: [
    'amount',
    'orderamount',
    'quantity',
    'qty',
    'количество',
    'количествоордера',
    'кількість',
    'кількістьордера',
  ],
  total: [
    'total',
    'quoteamount',
    'cost',
    'value',
    'turnover',
    'ordervalue',
    'сумма',
    'сума',
    'суммаисполненногоордера',
    'сумавиконаногоордера',
    'всего',
    'всього',
    'загалом',
  ],
  fee: ['fee', 'fees', 'commission', 'feeamount', 'commissionamount', 'комиссия', 'комісія'],
  feeCoin: [
    'feecoin',
    'commissionasset',
    'feeasset',
    'валютакомиссии',
    'монетакомиссии',
    'валютакомісії',
    'монетакомісії',
  ],
  orderId: [
    'ordernumber',
    'orderid',
    'orderno',
    'id',
    'ордера',
    'номерордера',
    'ідентифікаторордера',
    'идентификаторордера',
  ],
} as const;

const FILLED_STATUSES = new Set(['filled', 'completed', 'closed', 'success', 'successful', 'executed']);
const NON_FILLED_STATUSES = new Set([
  'canceled',
  'cancelled',
  'expired',
  'rejected',
  'pending',
  'new',
  'partiallyfilled',
  'partialfilled',
]);

// Binance translates side and status values when the export is generated in a
// localized interface. Map them back to the internal English values first.
const STATUS_ALIASES: Record<string, string> = {
  выполнен: 'filled',
  выполнено: 'filled',
  выполненный: 'filled',
  исполнен: 'filled',
  исполнено: 'filled',
  исполненный: 'filled',
  завершен: 'filled',
  завершено: 'filled',
  виконано: 'filled',
  виконаний: 'filled',
  виконана: 'filled',
  виконане: 'filled',
  отменен: 'canceled',
  отменено: 'canceled',
  скасовано: 'canceled',
  скасований: 'canceled',
  скасована: 'canceled',
  истек: 'expired',
  истекший: 'expired',
  прострочено: 'expired',
  прострочений: 'expired',
  отклонен: 'rejected',
  отклонено: 'rejected',
  відхилено: 'rejected',
  відхилений: 'rejected',
  новый: 'new',
  новая: 'new',
  новий: 'new',
  нова: 'new',
  вобработке: 'pending',
  вобробці: 'pending',
  частичновыполнен: 'partiallyfilled',
  частичновыполнено: 'partiallyfilled',
  часткововиконано: 'partiallyfilled',
  часткововиконаний: 'partiallyfilled',
  частичноисполнен: 'partiallyfilled',
  частичноисполнено: 'partiallyfilled',
};

const STATUS_LABEL_KEYS: Record<string, MessageKey> = {
  canceled: 'csv.status.canceled',
  cancelled: 'csv.status.cancelled',
  expired: 'csv.status.expired',
  rejected: 'csv.status.rejected',
  pending: 'csv.status.pending',
  new: 'csv.status.new',
  partiallyfilled: 'csv.status.partiallyfilled',
  partialfilled: 'csv.status.partialfilled',
};

function statusLabel(language: Language, status: string): string {
  const key = STATUS_LABEL_KEYS[status];
  return key ? translate(language, key) : status;
}

export function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function normalizeValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function findField(fields: string[], aliases: readonly string[]): string | undefined {
  return aliases.find((alias) => fields.includes(alias));
}

function firstField(fields: string[], aliases: readonly string[]): string | undefined {
  return findField(fields, aliases);
}

function valueOf(row: CsvRow, field: string | undefined): string {
  return field ? normalizeValue(row[field]) : '';
}

function parseNumber(value: string): number {
  if (!value) return Number.NaN;
  const cleaned = value.replace(/,/g, '').replace(/\s/g, '').replace(/_/g, '');
  if (!cleaned || cleaned === '-') return Number.NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

interface AssetNumber {
  value: number;
  asset: string;
}

/**
 * Current Binance trade exports can put the asset inside the value, e.g.
 * "0.10000000ETH", "240.00000000USDT", or "240.00000000USDC".
 * Older exports use bare numbers.
 */
function parseAssetNumber(raw: string, knownAssets: string[] = []): AssetNumber {
  let cleaned = raw.trim().replace(/\s/g, '');
  let asset = '';
  const assets = [...new Set(knownAssets.map((item) => item.toUpperCase()).filter(Boolean))]
    .sort((left, right) => right.length - left.length);

  for (const candidate of assets) {
    if (cleaned.toUpperCase().endsWith(candidate)) {
      cleaned = cleaned.slice(0, -candidate.length);
      asset = candidate;
      break;
    }
  }

  if (!asset) {
    const trailingTicker = cleaned.match(
      /^([+-]?(?:\d[\d,]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)([A-Za-z][A-Za-z0-9]*)$/,
    );
    if (trailingTicker) {
      cleaned = trailingTicker[1];
      asset = trailingTicker[2].toUpperCase();
    }
  }

  return { value: parseNumber(cleaned), asset };
}

function parseTime(value: string): number {
  const cleaned = value.trim();
  if (!cleaned) return Number.NaN;

  if (/^\d+$/.test(cleaned)) {
    const numeric = Number(cleaned);
    if (!Number.isFinite(numeric)) return Number.NaN;
    return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
  }

  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?$/.test(cleaned)) {
    return Date.parse(`${cleaned.replace(' ', 'T')}Z`);
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return Date.parse(`${cleaned}T00:00:00Z`);
  }

  return Date.parse(cleaned);
}

function splitPair(
  rawPair: string,
): { symbol: string; baseAsset: string; quoteAsset: SupportedQuote } | null {
  const symbol = rawPair.toUpperCase().replace(/[\s/_-]/g, '');
  const parsed = splitSymbol(symbol);
  return parsed ? { symbol, ...parsed } : null;
}

function normalizeStatus(status: string): string {
  const normalized = status
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}]/gu, '');
  return STATUS_ALIASES[normalized] ?? normalized;
}

function normalizeSide(value: string): TradeSide | null {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}]/gu, '');

  if (normalized === 'buy' || normalized.includes('покуп') || normalized.startsWith('куп')) {
    return 'BUY';
  }
  if (normalized === 'sell' || normalized.includes('прода')) {
    return 'SELL';
  }
  return null;
}

function isCompletedStatus(status: string): boolean {
  const normalized = normalizeStatus(status);
  if (!normalized) return true;
  if (NON_FILLED_STATUSES.has(normalized)) return false;
  return FILLED_STATUSES.has(normalized);
}

function hashString(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function tradeId(parts: {
  orderId: string;
  tradedAt: number;
  symbol: string;
  side: TradeSide;
  price: number;
  quantity: number;
  total: number;
  fee: number;
  feeCoin: string;
}): string {
  return `tr_${hashString(
    [
      parts.orderId,
      parts.tradedAt,
      parts.symbol,
      parts.side,
      parts.price,
      parts.quantity,
      parts.total,
      parts.fee,
      parts.feeCoin,
    ].join('|'),
  )}`;
}

export function parseCsvImport(
  text: string,
  fileName = 'orders.csv',
  language: Language = 'en',
): CsvImportResult {
  const parsed = Papa.parse<CsvRow>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: normalizeHeader,
    delimitersToGuess: [',', ';', '\t', '|'],
  });

  const fields = parsed.meta.fields ?? [];
  const fieldMap = {
    time: firstField(fields, HEADER_ALIASES.time),
    pair: firstField(fields, HEADER_ALIASES.pair),
    side: firstField(fields, HEADER_ALIASES.side),
    type: firstField(fields, HEADER_ALIASES.type),
    status: firstField(fields, HEADER_ALIASES.status),
    price: firstField(fields, HEADER_ALIASES.price),
    executed: firstField(fields, HEADER_ALIASES.executed),
    amount: firstField(fields, HEADER_ALIASES.amount),
    total: firstField(fields, HEADER_ALIASES.total),
    fee: firstField(fields, HEADER_ALIASES.fee),
    feeCoin: firstField(fields, HEADER_ALIASES.feeCoin),
    orderId: firstField(fields, HEADER_ALIASES.orderId),
  };

  const hasPair = Boolean(fieldMap.pair);
  const hasTime = Boolean(fieldMap.time);
  const hasSide = Boolean(fieldMap.side || fieldMap.type);
  const hasQuantity = Boolean(fieldMap.executed || fieldMap.amount);
  const hasValuation = Boolean(fieldMap.price || fieldMap.total);

  if (!hasPair || !hasTime || !hasSide || !hasQuantity || !hasValuation) {
    throw new Error(translate(language, 'csv.missingColumns'));
  }

  const hasOrderNumber = Boolean(fieldMap.orderId && fieldMap.orderId !== 'id');
  const format: CsvImportResult['summary']['format'] =
    fieldMap.status ||
    hasOrderNumber ||
    fields.includes('orderprice') ||
    fields.includes('orderamount')
      ? 'Binance order history'
      : fieldMap.fee || fieldMap.feeCoin || fieldMap.executed
        ? 'Binance trade history'
        : 'CSV';
  const sourceType =
    format === 'Binance order history'
      ? ('order-history' as const)
      : format === 'Binance trade history'
        ? ('trade-history' as const)
        : ('csv' as const);

  const statusCounts = new Map<string, number>();
  const unsupportedMarkets = new Set<string>();
  const warnings: string[] = [];
  const trades: Trade[] = [];
  const idOccurrences = new Map<string, number>();
  let invalidCount = 0;
  let badSideCount = 0;
  let badTimeCount = 0;

  if (parsed.errors.length > 0) {
    const errorCount = parsed.errors.filter((error) => error.type !== 'FieldMismatch').length;
    if (parsed.errors[0]?.code === 'UndetectableDelimiter') {
      warnings.push(translate(language, 'csv.delimiter'));
    } else if (errorCount > 0) {
      warnings.push(plural(language, 'csv.formatting', errorCount));
    }
  }

  parsed.data.forEach((row) => {
    const pairRaw = valueOf(row, fieldMap.pair);
    if (!pairRaw) {
      invalidCount += 1;
      return;
    }

    const sideRaw = valueOf(row, fieldMap.side) || valueOf(row, fieldMap.type);
    const side = normalizeSide(sideRaw);
    if (!side) {
      badSideCount += 1;
      return;
    }

    if (fieldMap.status) {
      const status = valueOf(row, fieldMap.status);
      if (!isCompletedStatus(status)) {
        const normalized = normalizeStatus(status) || 'unknown';
        statusCounts.set(normalized, (statusCounts.get(normalized) ?? 0) + 1);
        return;
      }
    }

    const pair = splitPair(pairRaw);
    if (!pair) {
      unsupportedMarkets.add(pairRaw.toUpperCase());
      return;
    }

    const tradedAt = parseTime(valueOf(row, fieldMap.time));
    if (!Number.isFinite(tradedAt)) {
      badTimeCount += 1;
      return;
    }

    const knownAssets = [pair.baseAsset, pair.quoteAsset];
    const executed = parseAssetNumber(valueOf(row, fieldMap.executed), knownAssets);
    const amount = parseAssetNumber(valueOf(row, fieldMap.amount), knownAssets);
    const priceValue = parseAssetNumber(valueOf(row, fieldMap.price), knownAssets);
    const totalValue = parseAssetNumber(valueOf(row, fieldMap.total), knownAssets);
    let quantity = Number.NaN;
    let price = priceValue.value;
    let total = Number.NaN;

    const assignQuantity = (value: number) => {
      if (Number.isFinite(value) && value > 0 && !Number.isFinite(quantity)) quantity = value;
    };
    const assignTotal = (value: number) => {
      if (Number.isFinite(value) && value > 0 && !Number.isFinite(total)) total = value;
    };

    if (Number.isFinite(executed.value)) {
      if (executed.asset === pair.quoteAsset) assignTotal(executed.value);
      else assignQuantity(executed.value);
    }

    if (Number.isFinite(amount.value)) {
      if (amount.asset === pair.baseAsset) {
        assignQuantity(amount.value);
      } else if (amount.asset === pair.quoteAsset) {
        assignTotal(amount.value);
      } else {
        // Older order history lists both "Order Amount" and "Executed" as base
        // quantities. Newer exports can list "Executed" as base and "Amount" as quote.
        const amountLooksLikeQuote =
          Number.isFinite(quantity) &&
          Number.isFinite(price) &&
          price > 0 &&
          Math.abs(amount.value - quantity * price) <=
            Math.max(0.01, Math.abs(amount.value) * 0.01);
        if (amountLooksLikeQuote) assignTotal(amount.value);
        else assignQuantity(amount.value);
      }
    }

    if (totalValue.asset === pair.baseAsset && !executed.asset && !amount.asset) {
      assignQuantity(totalValue.value);
    } else {
      assignTotal(totalValue.value);
    }

    if (!Number.isFinite(quantity) && Number.isFinite(total) && Number.isFinite(price) && price > 0) {
      quantity = total / price;
    }
    if (!Number.isFinite(price) && Number.isFinite(total) && Number.isFinite(quantity) && quantity > 0) {
      price = total / quantity;
    }
    if (!Number.isFinite(total) && Number.isFinite(price) && Number.isFinite(quantity)) {
      total = price * quantity;
    }

    if (
      !Number.isFinite(quantity) ||
      !Number.isFinite(price) ||
      !Number.isFinite(total) ||
      quantity <= 0 ||
      price <= 0 ||
      total <= 0
    ) {
      invalidCount += 1;
      return;
    }

    const feeValue = parseAssetNumber(valueOf(row, fieldMap.fee), knownAssets);
    const fee = Number.isFinite(feeValue.value) ? feeValue.value : 0;
    const feeCoin = feeValue.asset || valueOf(row, fieldMap.feeCoin).toUpperCase();
    const orderId = valueOf(row, fieldMap.orderId);
    const baseId = tradeId({
      orderId,
      tradedAt,
      symbol: pair.symbol,
      side,
      price,
      quantity,
      total,
      fee,
      feeCoin,
    });
    const occurrence = (idOccurrences.get(baseId) ?? 0) + 1;
    idOccurrences.set(baseId, occurrence);
    const id = occurrence === 1 ? baseId : `${baseId}_${occurrence}`;

    trades.push({
      id,
      orderId: orderId || undefined,
      tradedAt,
      symbol: pair.symbol,
      baseAsset: pair.baseAsset,
      quoteAsset: pair.quoteAsset,
      side,
      price,
      quantity,
      total,
      fee,
      feeCoin,
      sourceFile: fileName,
      sourceType,
    });
  });

  trades.sort((left, right) => left.tradedAt - right.tradedAt || left.id.localeCompare(right.id));

  statusCounts.forEach((count, status) => {
    warnings.push(
      plural(language, 'csv.skippedStatus', count, {
        status: statusLabel(language, status),
      }),
    );
  });
  if (statusCounts.size > 0) {
    warnings.push(translate(language, 'csv.completedOnly'));
  }
  if (unsupportedMarkets.size > 0) {
    const list = Array.from(unsupportedMarkets).slice(0, 4).join(', ');
    const extra =
      unsupportedMarkets.size > 4
        ? translate(language, 'csv.andMore', {
            count: unsupportedMarkets.size - 4,
          })
        : '';
    warnings.push(
      translate(language, 'csv.unsupportedMarkets', {
        markets: counted(language, 'common.market', unsupportedMarkets.size),
        list,
        extra,
      }),
    );
  }
  if (badSideCount > 0) {
    warnings.push(plural(language, 'csv.badSide', badSideCount));
  }
  if (badTimeCount > 0) {
    warnings.push(plural(language, 'csv.badTime', badTimeCount));
  }
  if (invalidCount > 0) {
    warnings.push(plural(language, 'csv.invalidAmounts', invalidCount));
  }
  if (trades.length === 0) {
    warnings.push(translate(language, 'csv.noneFound'));
  }

  const buyRows = trades.filter((trade) => trade.side === 'BUY').length;
  const sellRows = trades.filter((trade) => trade.side === 'SELL').length;
  const markets = Array.from(new Set(trades.map((trade) => trade.symbol))).sort();
  const dateFrom = trades.length > 0 ? trades[0].tradedAt : null;
  const dateTo = trades.length > 0 ? trades[trades.length - 1].tradedAt : null;

  return {
    trades,
    summary: {
      fileName,
      format,
      totalRows: parsed.data.length,
      acceptedRows: trades.length,
      skippedRows: Math.max(0, parsed.data.length - trades.length),
      buyRows,
      sellRows,
      markets,
      dateFrom,
      dateTo,
      warnings,
    },
  };
}

export function mergeTrades(
  existing: Trade[],
  incoming: Trade[],
): { trades: Trade[]; added: number; duplicates: number } {
  const tradeMap = new Map(existing.map((trade) => [trade.id, trade]));
  let added = 0;
  let duplicates = 0;

  incoming.forEach((trade) => {
    if (tradeMap.has(trade.id)) {
      duplicates += 1;
      return;
    }
    tradeMap.set(trade.id, trade);
    added += 1;
  });

  return {
    trades: Array.from(tradeMap.values()).sort(
      (left, right) => left.tradedAt - right.tradedAt || left.id.localeCompare(right.id),
    ),
    added,
    duplicates,
  };
}
