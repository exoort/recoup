import { describe, expect, it } from 'vitest';
import { normalizeTrades } from '../src/domain/trades';

describe('normalizeTrades', () => {
  it('restores USDT and USDC trades from older storage without quoteAsset', () => {
    const result = normalizeTrades([
      { id: 'a', symbol: 'BTCUSDT', tradedAt: 1, side: 'BUY', price: 100, quantity: 1 },
      { id: 'b', symbol: 'ethusdc', tradedAt: 2, side: 'SELL', price: 2000, quantity: 0.5 },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      symbol: 'BTCUSDT',
      baseAsset: 'BTC',
      quoteAsset: 'USDT',
      total: 100,
    });
    expect(result[1]).toMatchObject({
      symbol: 'ETHUSDC',
      baseAsset: 'ETH',
      quoteAsset: 'USDC',
      total: 1000,
    });
  });

  it('infers the quote from the symbol instead of stale stored metadata', () => {
    const [trade] = normalizeTrades([
      {
        id: 'a',
        symbol: 'SOLUSDC',
        baseAsset: 'SOL',
        quoteAsset: 'USDT',
        tradedAt: 1,
        side: 'BUY',
        price: 150,
        quantity: 2,
      },
    ]);

    expect(trade.quoteAsset).toBe('USDC');
  });

  it('drops symbols with an unsupported quote asset', () => {
    const result = normalizeTrades([
      { id: 'a', symbol: 'ETHBTC', tradedAt: 1, side: 'BUY', price: 1, quantity: 1 },
      { id: 'b', symbol: 'BTCUSDT', tradedAt: 2, side: 'BUY', price: 1, quantity: 1 },
    ]);

    expect(result.map((trade) => trade.symbol)).toEqual(['BTCUSDT']);
  });
});
