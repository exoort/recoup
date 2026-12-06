const ENDPOINTS = [
  'https://data-api.binance.vision/api/v3/ticker/price',
  'https://api.binance.com/api/v3/ticker/price',
];

const BATCH_SIZE = 80;

interface BinanceTicker {
  symbol: string;
  price: string;
}

interface BinanceErrorBody {
  code?: number;
  msg?: string;
}

export interface TickerResult {
  prices: Record<string, number>;
  updatedAt: number;
}

export interface FetchBinancePricesOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

class BinanceRequestError extends Error {
  status: number | null;
  code: number | null;

  constructor(message: string, status: number | null = null, code: number | null = null) {
    super(message);
    this.name = 'BinanceRequestError';
    this.status = status;
    this.code = code;
  }
}

function abortError(): DOMException {
  return new DOMException('The market data request was aborted.', 'AbortError');
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException && error.name === 'AbortError'
  ) || (error instanceof Error && error.name === 'AbortError');
}

function isInvalidSymbolError(error: unknown): boolean {
  return (
    error instanceof BinanceRequestError &&
    (error.code === -1121 || /invalid symbol/i.test(error.message))
  );
}

async function fetchBatch(
  endpoint: string,
  symbols: string[],
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Record<string, number>> {
  if (externalSignal?.aborted) throw abortError();

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  externalSignal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const query = encodeURIComponent(JSON.stringify(symbols));
    const response = await fetch(`${endpoint}?symbols=${query}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      let body: BinanceErrorBody = {};
      try {
        body = (await response.json()) as BinanceErrorBody;
      } catch {
        // Keep the HTTP status as the useful diagnostic.
      }
      throw new BinanceRequestError(
        body.msg || `Binance market data returned ${response.status}`,
        response.status,
        typeof body.code === 'number' ? body.code : null,
      );
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload)) {
      throw new BinanceRequestError('Unexpected market data response');
    }

    const prices: Record<string, number> = {};
    (payload as BinanceTicker[]).forEach((ticker) => {
      const parsed = Number(ticker.price);
      if (Number.isFinite(parsed) && parsed > 0) {
        prices[ticker.symbol] = parsed;
      }
    });

    if (Object.keys(prices).length === 0) {
      throw new BinanceRequestError('No usable prices returned');
    }

    return prices;
  } catch (error) {
    if (externalSignal?.aborted) throw abortError();
    if (isAbortError(error)) {
      throw new BinanceRequestError('Market data request timed out');
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', abortFromCaller);
  }
}

async function fetchBatchWithFallback(
  symbols: string[],
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Record<string, number>> {
  let lastError: unknown = null;
  let invalidSymbolError: BinanceRequestError | null = null;

  for (const endpoint of ENDPOINTS) {
    try {
      return await fetchBatch(endpoint, symbols, timeoutMs, externalSignal);
    } catch (error) {
      if (isAbortError(error) || externalSignal?.aborted) throw error;
      if (isInvalidSymbolError(error)) {
        invalidSymbolError = error as BinanceRequestError;
      }
      lastError = error;
    }
  }

  if (invalidSymbolError) throw invalidSymbolError;
  throw lastError instanceof Error ? lastError : new Error('Market data unavailable');
}

async function fetchWithRecovery(
  symbols: string[],
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Record<string, number>> {
  try {
    return await fetchBatchWithFallback(symbols, timeoutMs, externalSignal);
  } catch (error) {
    if (isAbortError(error) || externalSignal?.aborted) throw error;

    if (isInvalidSymbolError(error) && symbols.length > 1) {
      const midpoint = Math.ceil(symbols.length / 2);
      const [left, right] = await Promise.all([
        fetchWithRecovery(symbols.slice(0, midpoint), timeoutMs, externalSignal),
        fetchWithRecovery(symbols.slice(midpoint), timeoutMs, externalSignal),
      ]);
      return { ...left, ...right };
    }

    if (isInvalidSymbolError(error)) return {};
    throw error;
  }
}

export async function fetchBinancePrices(
  symbols: string[],
  options: FetchBinancePricesOptions = {},
): Promise<TickerResult> {
  if (symbols.length === 0) return { prices: {}, updatedAt: Date.now() };

  const uniqueSymbols = Array.from(new Set(symbols.map((symbol) => symbol.toUpperCase())));
  const timeoutMs = options.timeoutMs ?? 10_000;
  const prices: Record<string, number> = {};

  for (let index = 0; index < uniqueSymbols.length; index += BATCH_SIZE) {
    const chunk = uniqueSymbols.slice(index, index + BATCH_SIZE);
    const chunkPrices = await fetchWithRecovery(chunk, timeoutMs, options.signal);
    Object.assign(prices, chunkPrices);
  }

  if (options.signal?.aborted) throw abortError();
  if (Object.keys(prices).length === 0) {
    throw new Error('Market data unavailable');
  }

  return { prices, updatedAt: Date.now() };
}
