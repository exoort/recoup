import { describe, expect, it } from 'vitest';
import { buildOpenLots } from '../src/domain/portfolio';
import { buildPositionViews } from '../src/domain/positions';
import type { Trade } from '../src/domain/types';

function trade(overrides: Partial<Trade> & Pick<Trade, 'id' | 'tradedAt' | 'side' | 'price' | 'quantity'>): Trade {
  return {
    symbol: 'BTCUSDT',
    baseAsset: 'BTC',
    quoteAsset: 'USDT',
    total: overrides.price * overrides.quantity,
    fee: 0,
    feeCoin: '',
    ...overrides,
  };
}

describe('buildOpenLots', () => {
  it('consumes lots FIFO when sells are present', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({ id: 'b2', tradedAt: 2, side: 'BUY', price: 200, quantity: 1, total: 200 }),
      trade({ id: 's1', tradedAt: 3, side: 'SELL', price: 300, quantity: 1.5, total: 450 }),
    ];

    const result = buildOpenLots(trades);

    expect(result.lots).toHaveLength(1);
    expect(result.lots[0]).toMatchObject({
      originalQty: 1,
      remainingQty: 0.5,
      remainingCost: 100,
      partialSold: true,
    });
    expect(result.warnings).toHaveLength(0);
  });

  it('records FIFO-matched sells with net proceeds and realized P&L', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({ id: 'b2', tradedAt: 2, side: 'BUY', price: 200, quantity: 2, total: 400 }),
      trade({
        id: 's1',
        tradedAt: 3,
        side: 'SELL',
        price: 300,
        quantity: 1.5,
        total: 450,
        fee: 1.5,
        feeCoin: 'USDT',
      }),
      trade({
        id: 's2',
        tradedAt: 4,
        side: 'SELL',
        price: 50,
        quantity: 2,
        total: 100,
      }),
    ];

    const result = buildOpenLots(trades);

    expect(result.lots).toHaveLength(0);
    expect(result.sells).toHaveLength(2);

    const [firstSell, secondSell] = result.sells;
    expect(firstSell).toMatchObject({
      quantity: 1.5,
      grossProceeds: 450,
      fee: 1.5,
      feeCoin: 'USDT',
      matchedQty: 1.5,
      unmatchedQty: 0,
      matchedCost: 200,
      realizedPnl: 248.5,
    });
    expect(firstSell.netProceeds).toBeCloseTo(448.5);

    expect(secondSell).toMatchObject({
      quantity: 2,
      grossProceeds: 100,
      matchedQty: 1.5,
      unmatchedQty: 0.5,
      matchedCost: 300,
      realizedPnl: -225,
    });
    expect(result.warnings[0]).toMatch(/0\.5 BTC was left unmatched/i);
  });

  it('treats a base-asset sell fee as an expense at the sell price', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({
        id: 's1',
        tradedAt: 2,
        side: 'SELL',
        price: 150,
        quantity: 1,
        total: 150,
        fee: 0.01,
        feeCoin: 'BTC',
      }),
    ];

    const result = buildOpenLots(trades);
    const [sell] = result.sells;

    expect(sell.netProceeds).toBeCloseTo(148.5);
    expect(sell.matchedCost).toBe(100);
    expect(sell.realizedPnl).toBeCloseTo(48.5);
    expect(result.lots).toHaveLength(0);
  });

  it('includes buy fees in cost basis and removes base-asset fees from quantity', () => {
    const trades = [
      trade({
        id: 'b1',
        tradedAt: 1,
        side: 'BUY',
        price: 1000,
        quantity: 1,
        total: 1000,
        fee: 0.01,
        feeCoin: 'BTC',
      }),
    ];

    const result = buildOpenLots(trades);
    const lot = result.lots[0];

    expect(lot.remainingQty).toBeCloseTo(0.99);
    expect(lot.remainingCost).toBe(1000);
    expect(lot.remainingCost / lot.remainingQty).toBeCloseTo(1010.101, 3);
  });

  it('adds quote-asset buy fees to cost basis', () => {
    const trades = [
      trade({
        id: 'b1',
        tradedAt: 1,
        side: 'BUY',
        price: 100,
        quantity: 2,
        total: 200,
        fee: 1,
        feeCoin: 'USDT',
      }),
    ];

    const result = buildOpenLots(trades);
    expect(result.lots[0].remainingCost).toBe(201);
  });

  it('keeps USDC-quoted lots separate and includes USDC fees', () => {
    const trades = [
      trade({
        id: 'b1',
        symbol: 'ETHUSDC',
        baseAsset: 'ETH',
        quoteAsset: 'USDC',
        tradedAt: 1,
        side: 'BUY',
        price: 2000,
        quantity: 1,
        total: 2000,
        fee: 2,
        feeCoin: 'USDC',
      }),
      trade({
        id: 'b2',
        symbol: 'ETHUSDT',
        baseAsset: 'ETH',
        quoteAsset: 'USDT',
        tradedAt: 2,
        side: 'BUY',
        price: 2100,
        quantity: 1,
        total: 2100,
      }),
    ];

    const result = buildOpenLots(trades);

    expect(result.lots).toHaveLength(2);
    expect(result.lots[0]).toMatchObject({
      symbol: 'ETHUSDC',
      quoteAsset: 'USDC',
      remainingCost: 2002,
    });
    expect(result.lots[1]).toMatchObject({
      symbol: 'ETHUSDT',
      quoteAsset: 'USDT',
      remainingCost: 2100,
    });
  });

  it('warns about sells that exceed tracked holdings', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 0.2, total: 20 }),
      trade({ id: 's1', tradedAt: 2, side: 'SELL', price: 110, quantity: 1, total: 110 }),
    ];

    const result = buildOpenLots(trades);
    expect(result.lots).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/more BTC was sold/i);
  });
});

describe('buildPositionViews', () => {
  it('marks individual lots ready and calculates recovery selling', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({ id: 'b2', tradedAt: 2, side: 'BUY', price: 200, quantity: 1, total: 200 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { BTCUSDT: 230 }, 20);

    expect(position.quantity).toBe(2);
    expect(position.cost).toBe(300);
    expect(position.avgEntry).toBe(150);
    expect(position.currentPrice).toBe(230);
    expect(position.pnl).toBeCloseTo(160);
    expect(position.pnlPct).toBeCloseTo(53.333, 2);
    expect(position.readyLotCount).toBe(1);
    expect(position.isReady).toBe(true);
    expect(position.readyCost).toBe(100);
    expect(position.readyCashOut).toBe(100);
    expect(position.readySellQty).toBeCloseTo(100 / 230);
    expect(position.targetProgressPct).toBeCloseTo(100 / 3);

    const [newer, older] = position.lots;
    expect(newer).toMatchObject({ sourceTradeId: 'b2', isReady: false });
    expect(newer.requiredRisePct).toBeCloseTo((240 / 230 - 1) * 100);
    expect(newer.sellQtyAtCurrent).toBeNull();
    expect(older.isReady).toBe(true);
    expect(older.sellQtyAtCurrent).toBeCloseTo(100 / 230);
    expect(older.cashOutAtCurrent).toBeCloseTo(100);
    expect(older.cashOutAtTarget).toBeCloseTo(100);
    expect(older.remainingQtyAtCurrent).toBeCloseTo(1 - 100 / 230);
    expect(older.remainingValueAtCurrent).toBeCloseTo(130);
  });

  it('fixes only the selected buy order at break-even', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({ id: 'b2', tradedAt: 2, side: 'BUY', price: 200, quantity: 1, total: 200 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { BTCUSDT: 110 }, 20, 'recover', [
      'lot_b1',
    ]);

    expect(position.breakEvenLotCount).toBe(1);
    expect(position.readyLotCount).toBe(1);
    expect(position.readyCashOut).toBeCloseTo(100);
    expect(position.readySellQty).toBeCloseTo(100 / 110);

    const older = position.lots.find((lot) => lot.sourceTradeId === 'b1');
    const newer = position.lots.find((lot) => lot.sourceTradeId === 'b2');
    expect(older).toMatchObject({
      isBreakEven: true,
      isReady: true,
      targetPrice: 100,
    });
    expect(older?.sellQtyAtCurrent).toBeCloseTo(100 / 110);
    expect(older?.cashOutAtCurrent).toBeCloseTo(100);
    expect(newer).toMatchObject({
      isBreakEven: false,
      isReady: false,
      targetPrice: 240,
    });
  });

  it('closes a break-even fix at its entry with no gain or loss', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { BTCUSDT: 100 }, 20, 'recover', [
      'lot_b1',
    ]);
    const [lot] = position.lots;

    expect(lot.isBreakEven).toBe(true);
    expect(lot.isReady).toBe(true);
    expect(lot.sellQtyAtCurrent).toBeCloseTo(1);
    expect(lot.cashOutAtCurrent).toBeCloseTo(100);
    expect(lot.remainingQtyAtCurrent).toBeCloseTo(0);
  });

  it('recovers cost for a break-even fix even in profit-only mode', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { BTCUSDT: 110 }, 20, 'profit', [
      'lot_b1',
    ]);
    const [lot] = position.lots;

    expect(lot.isBreakEven).toBe(true);
    expect(lot.sellQtyAtCurrent).toBeCloseTo(100 / 110);
    expect(lot.cashOutAtCurrent).toBeCloseTo(100);
    expect(lot.remainingQtyAtCurrent).toBeCloseTo(1 - 100 / 110);
    expect(lot.remainingValueAtCurrent).toBeCloseTo(10);
  });

  it('leaves free upside when a break-even fix trades above its entry', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { BTCUSDT: 160 }, 20, 'recover', [
      'lot_b1',
    ]);
    const [lot] = position.lots;

    expect(lot.isBreakEven).toBe(true);
    expect(lot.sellQtyAtCurrent).toBeCloseTo(100 / 160);
    expect(lot.cashOutAtCurrent).toBeCloseTo(100);
    expect(lot.remainingQtyAtCurrent).toBeCloseTo(1 - 100 / 160);
    expect(lot.remainingValueAtCurrent).toBeCloseTo(60);
    expect(lot.sellQtyAtTarget).toBeCloseTo(1);
    expect(lot.cashOutAtTarget).toBeCloseTo(100);
  });

  it('sells only the profit in profit-only mode', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({ id: 'b2', tradedAt: 2, side: 'BUY', price: 200, quantity: 1, total: 200 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { BTCUSDT: 230 }, 20, 'profit');

    expect(position.readyLotCount).toBe(1);
    expect(position.readyCost).toBe(100);
    expect(position.readyCashOut).toBeCloseTo(130);
    expect(position.readySellQty).toBeCloseTo(130 / 230);

    const older = position.lots.find((lot) => lot.sourceTradeId === 'b1');
    const newer = position.lots.find((lot) => lot.sourceTradeId === 'b2');
    expect(older).toMatchObject({ isReady: true });
    expect(older?.sellQtyAtTarget).toBeCloseTo(1 - 100 / 120);
    expect(older?.cashOutAtTarget).toBeCloseTo(20);
    expect(older?.cashOutAtCurrent).toBeCloseTo(130);
    expect(older?.remainingQtyAtCurrent).toBeCloseTo(100 / 230);
    expect(older?.remainingValueAtCurrent).toBeCloseTo(100);
    expect(newer).toMatchObject({ isReady: false, cashOutAtCurrent: null });
  });

  it('keeps the quote asset and recovery math in USDC', () => {
    const trades = [
      trade({
        id: 'b1',
        symbol: 'ETHUSDC',
        baseAsset: 'ETH',
        quoteAsset: 'USDC',
        tradedAt: 1,
        side: 'BUY',
        price: 2000,
        quantity: 1,
        total: 2000,
        fee: 4,
        feeCoin: 'USDC',
      }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, { ETHUSDC: 2500 }, 20);

    expect(position.quoteAsset).toBe('USDC');
    expect(position.cost).toBe(2004);
    expect(position.readyCost).toBe(2004);
    expect(position.readyCashOut).toBe(2004);
    expect(position.readySellQty).toBeCloseTo(2004 / 2500);
  });

  it('reaches full recovery progress only when every open lot is ready', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 1, total: 100 }),
      trade({ id: 'b2', tradedAt: 2, side: 'BUY', price: 200, quantity: 1, total: 200 }),
    ];
    const { lots } = buildOpenLots(trades);

    const [partial] = buildPositionViews(lots, { BTCUSDT: 250 }, 20);
    expect(partial.targetProgressPct).toBe(100);

    const [none] = buildPositionViews(lots, { BTCUSDT: 110 }, 20);
    expect(none.targetProgressPct).toBe(0);
  });

  it('keeps profit-target metrics safe when a price is unavailable', () => {
    const trades = [
      trade({ id: 'b1', tradedAt: 1, side: 'BUY', price: 100, quantity: 2, total: 200 }),
    ];
    const { lots } = buildOpenLots(trades);
    const [position] = buildPositionViews(lots, {}, 20);

    expect(position.currentPrice).toBeNull();
    expect(position.pnl).toBeNull();
    expect(position.isReady).toBe(false);
    expect(position.readyCost).toBe(0);
    expect(position.readyCashOut).toBe(0);
    expect(position.targetPrice).toBe(120);
    expect(position.targetProgressPct).toBe(0);
  });
});
