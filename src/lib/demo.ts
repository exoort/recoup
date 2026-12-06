import type { Trade } from '../domain/types';

const DAY = 24 * 60 * 60 * 1000;

const FALLBACK_PRICES: Record<string, number> = {
  BTCUSDT: 46_000,
  ETHUSDT: 1_450,
  SOLUSDT: 140,
};

interface DemoSpec {
  base: string;
  discount: number;
  quantity: number;
  daysAgo: number;
  side?: 'BUY' | 'SELL';
}

const DEMO_SPECS: DemoSpec[] = [
  { base: 'BTC', discount: 0.78, quantity: 0.034, daysAgo: 96 },
  { base: 'ETH', discount: 0.72, quantity: 2.4, daysAgo: 72 },
  { base: 'SOL', discount: 0.68, quantity: 18, daysAgo: 58 },
  { base: 'BTC', discount: 1.06, quantity: 0.018, daysAgo: 34 },
  { base: 'ETH', discount: 1.18, quantity: 5.5, daysAgo: 22 },
  { base: 'BTC', discount: 1.12, quantity: 0.034, daysAgo: 14, side: 'SELL' },
  { base: 'ETH', discount: 1.05, quantity: 1.2, daysAgo: 10, side: 'SELL' },
  { base: 'SOL', discount: 1.07, quantity: 9, daysAgo: 9 },
  { base: 'SOL', discount: 0.61, quantity: 5, daysAgo: 5, side: 'SELL' },
];

export function createDemoTrades(livePrices: Record<string, number> = {}): Trade[] {
  const now = Date.now();

  return DEMO_SPECS.map<Trade>((spec, index) => {
    const symbol = `${spec.base}USDT`;
    const marketPrice = livePrices[symbol] ?? FALLBACK_PRICES[symbol] ?? 100;
    const price = marketPrice * spec.discount;
    const quantity = spec.quantity;
    const total = price * quantity;

    return {
      id: `demo_${spec.base.toLowerCase()}_${index + 1}`,
      orderId: `DEMO-${index + 1}`,
      tradedAt: now - spec.daysAgo * DAY,
      symbol,
      baseAsset: spec.base,
      quoteAsset: 'USDT',
      side: spec.side ?? 'BUY',
      price,
      quantity,
      total,
      fee: 0,
      feeCoin: '',
      sourceFile: 'demo',
      sourceType: 'demo',
    };
  }).sort((left, right) => left.tradedAt - right.tradedAt);
}

export const DEMO_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];
