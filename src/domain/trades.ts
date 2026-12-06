import { splitSymbol, type Trade } from './types';

/**
 * Rehydrates trades from localStorage. Older saved trades predate the
 * quoteAsset field, so infer it from the pair symbol.
 */
export function normalizeTrades(value: unknown): Trade[] {
  if (!Array.isArray(value)) return [];

  const normalized: Trade[] = [];
  value.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const raw = item as Record<string, unknown>;
    if (
      typeof raw.id !== 'string' ||
      typeof raw.symbol !== 'string' ||
      typeof raw.tradedAt !== 'number' ||
      !Number.isFinite(raw.tradedAt) ||
      (raw.side !== 'BUY' && raw.side !== 'SELL') ||
      typeof raw.price !== 'number' ||
      !Number.isFinite(raw.price) ||
      raw.price <= 0 ||
      typeof raw.quantity !== 'number' ||
      !Number.isFinite(raw.quantity) ||
      raw.quantity <= 0
    ) {
      return;
    }

    const symbol = raw.symbol.trim().toUpperCase();
    const pair = splitSymbol(symbol);
    if (!pair) return;

    const baseAsset =
      typeof raw.baseAsset === 'string' && raw.baseAsset
        ? raw.baseAsset
        : pair.baseAsset;
    const total =
      typeof raw.total === 'number' && Number.isFinite(raw.total) && raw.total > 0
        ? raw.total
        : raw.price * raw.quantity;
    const fee = typeof raw.fee === 'number' && Number.isFinite(raw.fee) ? raw.fee : 0;
    const feeCoin = typeof raw.feeCoin === 'string' ? raw.feeCoin : '';
    const sourceType =
      raw.sourceType === 'order-history' ||
      raw.sourceType === 'trade-history' ||
      raw.sourceType === 'demo' ||
      raw.sourceType === 'csv'
        ? raw.sourceType
        : undefined;

    normalized.push({
      id: raw.id,
      orderId: typeof raw.orderId === 'string' ? raw.orderId : undefined,
      tradedAt: raw.tradedAt,
      symbol,
      baseAsset,
      quoteAsset: pair.quoteAsset,
      side: raw.side,
      price: raw.price,
      quantity: raw.quantity,
      total,
      fee,
      feeCoin,
      sourceFile: typeof raw.sourceFile === 'string' ? raw.sourceFile : undefined,
      sourceType,
    });
  });

  return normalized;
}
