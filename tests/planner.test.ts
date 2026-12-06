import { describe, expect, it } from 'vitest';
import {
  allocateBudget,
  buildBreakEvenSellDeals,
  buildLadderLevels,
  calculateBreakEvenOrders,
  calculateDeployable,
  calculateTargetAverageBuy,
  getPositionCap,
  projectPosition,
} from '../src/domain/planner';

const positions = [
  {
    symbol: 'BTCUSDT',
    avgEntry: 100,
    currentPrice: 80,
    quantity: 1,
    cost: 100,
  },
  {
    symbol: 'ETHUSDT',
    avgEntry: 50,
    currentPrice: 40,
    quantity: 10,
    cost: 500,
  },
  {
    symbol: 'SOLUSDT',
    avgEntry: 100,
    currentPrice: 130,
    quantity: 4,
    cost: 400,
  },
];

describe('cash planning primitives', () => {
  it('never returns a negative deployable balance', () => {
    expect(calculateDeployable(1000, 250)).toBe(750);
    expect(calculateDeployable(100, 250)).toBe(0);
  });

  it('caps an allocation by both budget share and added position size', () => {
    expect(
      getPositionCap(1000, 750, { maxAssetSharePct: 40, maxAddPct: 50 }),
    ).toBe(300);
    expect(
      getPositionCap(200, 750, { maxAssetSharePct: 40, maxAddPct: 50 }),
    ).toBe(100);
  });
});

describe('calculateTargetAverageBuy', () => {
  it('calculates the buy required to reach a lower average entry', () => {
    const result = calculateTargetAverageBuy({
      avgEntry: 40_000,
      currentPrice: 30_000,
      quantity: 1,
      targetAverage: 35_000,
    });

    expect(result.valid).toBe(true);
    expect(result.quantity).toBeCloseTo(1);
    expect(result.cost).toBeCloseTo(30_000);
    expect(result.newAvgEntry).toBeCloseTo(35_000);
  });

  it('rejects targets at or below the current market price', () => {
    const result = calculateTargetAverageBuy({
      avgEntry: 40_000,
      currentPrice: 30_000,
      quantity: 1,
      targetAverage: 29_000,
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/above the market price/i);
  });

  it('rejects targets that would not lower the average', () => {
    const result = calculateTargetAverageBuy({
      avgEntry: 40_000,
      currentPrice: 30_000,
      quantity: 1,
      targetAverage: 41_000,
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/below the current average/i);
  });

  it('explains that a profitable position cannot be averaged down', () => {
    const result = calculateTargetAverageBuy({
      avgEntry: 100,
      currentPrice: 120,
      quantity: 1,
      targetAverage: 110,
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/not below its average/i);
  });
});

describe('calculateBreakEvenOrders', () => {
  it('calculates the buy now and the sell later that return the original cost', () => {
    const result = calculateBreakEvenOrders({
      currentPrice: 80,
      quantity: 10,
      cost: 1000,
      sellPrice: 90,
    });

    expect(result.valid).toBe(true);
    expect(result.buyRequired).toBe(true);
    expect(result.buyQuantity).toBeCloseTo(10);
    expect(result.buyCost).toBeCloseTo(800);
    expect(result.sellQuantity).toBeCloseTo(20);
    expect(result.sellProceeds).toBeCloseTo(1800);
    expect(result.sellProceeds).toBeCloseTo(1000 + result.buyCost);
    expect(result.newAvgEntry).toBeCloseTo(90);
    expect(result.pnlAtSell).toBeCloseTo(0);
    expect(result.requiredRisePct).toBeCloseTo(12.5);
  });

  it('requires no buy when the sell price is at or above the average entry', () => {
    const atAverage = calculateBreakEvenOrders({
      currentPrice: 80,
      quantity: 10,
      cost: 1000,
      sellPrice: 100,
    });
    expect(atAverage.valid).toBe(true);
    expect(atAverage.buyRequired).toBe(false);
    expect(atAverage.buyQuantity).toBe(0);
    expect(atAverage.sellQuantity).toBe(10);
    expect(atAverage.pnlAtSell).toBeCloseTo(0);

    const aboveAverage = calculateBreakEvenOrders({
      currentPrice: 80,
      quantity: 10,
      cost: 1000,
      sellPrice: 110,
    });
    expect(aboveAverage.valid).toBe(true);
    expect(aboveAverage.buyRequired).toBe(false);
    expect(aboveAverage.pnlAtSell).toBeCloseTo(100);
  });

  it('rejects a sell price at or below the market price', () => {
    const result = calculateBreakEvenOrders({
      currentPrice: 80,
      quantity: 10,
      cost: 1000,
      sellPrice: 80,
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/above the current market price/i);
  });

  it('rejects a position that is not below its average entry', () => {
    const result = calculateBreakEvenOrders({
      currentPrice: 120,
      quantity: 10,
      cost: 1000,
      sellPrice: 130,
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/not below its average entry/i);
  });

  it('rejects invalid inputs', () => {
    const result = calculateBreakEvenOrders({
      currentPrice: 0,
      quantity: 10,
      cost: 1000,
      sellPrice: 90,
    });

    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/valid market/i);
  });
});

describe('buildBreakEvenSellDeals', () => {
  const makeLot = (
    id: string,
    openedAt: number,
    quantity: number,
    cost: number,
  ) => ({
    id,
    sourceTradeId: id,
    symbol: 'ETHUSDT',
    baseAsset: 'ETH',
    quoteAsset: 'USDT',
    openedAt,
    originalQty: quantity,
    remainingQty: quantity,
    remainingCost: cost,
    originalCost: cost,
    partialSold: false,
  });

  it('sorts closed buy orders oldest first and shows each order P&L', () => {
    const older = makeLot('older', 100, 1, 100);
    const newer = makeLot('newer', 200, 2, 80);
    const deals = buildBreakEvenSellDeals([newer, older], 60, 0, 0);

    expect(deals.map((deal) => deal.id)).toEqual(['older', 'newer']);
    expect(deals[0].entryPrice).toBeCloseTo(100);
    expect(deals[0].proceeds).toBeCloseTo(60);
    expect(deals[0].pnl).toBeCloseTo(-40);
    expect(deals[0].pnlPct).toBeCloseTo(-40);
    expect(deals[1].entryPrice).toBeCloseTo(40);
    expect(deals[1].proceeds).toBeCloseTo(120);
    expect(deals[1].pnl).toBeCloseTo(40);
    expect(deals[1].pnlPct).toBeCloseTo(50);
    expect(deals.reduce((sum, deal) => sum + deal.pnl, 0)).toBeCloseTo(0);
  });

  it('adds the planned buy as the last deal with its own P&L', () => {
    const deals = buildBreakEvenSellDeals(
      [makeLot('existing', 100, 1, 100)],
      60,
      1,
      30,
    );

    expect(deals).toHaveLength(2);
    expect(deals[1].isNew).toBe(true);
    expect(deals[1].quantity).toBeCloseTo(1);
    expect(deals[1].entryPrice).toBeCloseTo(30);
    expect(deals[1].pnl).toBeCloseTo(30);
    expect(deals[1].pnlPct).toBeCloseTo(100);
  });

  it('does not add a planned buy when no buy is required', () => {
    const deals = buildBreakEvenSellDeals(
      [makeLot('existing', 100, 1, 100)],
      100,
      0,
      0,
    );

    expect(deals).toHaveLength(1);
    expect(deals[0].pnl).toBeCloseTo(0);
    expect(deals[0].pnlPct).toBeCloseTo(0);
  });
});

describe('projectPosition', () => {
  it('recalculates quantity, average entry and loss after a dip buy', () => {
    const projected = projectPosition(
      { avgEntry: 40_000, currentPrice: 30_000, quantity: 1, cost: 40_000 },
      30_000,
    );

    expect(projected.boughtQty).toBeCloseTo(1);
    expect(projected.newQuantity).toBeCloseTo(2);
    expect(projected.newAvgEntry).toBeCloseTo(35_000);
    expect(projected.newLossPct).toBeCloseTo((60_000 - 70_000) / 700);
    expect(projected.avgReductionPct).toBeCloseTo(12.5);
  });
});

describe('allocateBudget', () => {
  const limits = { maxAssetSharePct: 80, maxAddPct: 100 };

  it('only allocates to losing positions and never exceeds deployable cash', () => {
    const allocations = allocateBudget({
      positions,
      budget: 300,
      limits,
      mode: 'balanced',
    });

    const total = Object.values(allocations).reduce((sum, value) => sum + value, 0);
    expect(total).toBeLessThanOrEqual(300.000001);
    expect(total).toBeCloseTo(300, 5);
    expect(allocations.SOLUSDT ?? 0).toBe(0);
    expect(allocations.BTCUSDT).toBeGreaterThan(0);
    expect(allocations.ETHUSDT).toBeGreaterThan(0);
  });

  it('respects the per-asset cap', () => {
    const allocations = allocateBudget({
      positions,
      budget: 600,
      limits: { maxAssetSharePct: 25, maxAddPct: 100 },
      mode: 'balanced',
    });

    expect(allocations.BTCUSDT).toBeLessThanOrEqual(150.000001);
    expect(allocations.ETHUSDT).toBeLessThanOrEqual(150.000001);
  });

  it('starts with the deepest drawdown in deepest-first mode', () => {
    const deepPositions = [
      { ...positions[0], symbol: 'AAAUSDT', avgEntry: 100, currentPrice: 50, quantity: 1, cost: 100 },
      { ...positions[1], symbol: 'BBBUSDT', avgEntry: 100, currentPrice: 90, quantity: 1, cost: 100 },
    ];
    const allocations = allocateBudget({
      positions: deepPositions,
      budget: 50,
      limits: { maxAssetSharePct: 100, maxAddPct: 100 },
      mode: 'deepest',
    });

    expect(allocations.AAAUSDT).toBeCloseTo(50);
    expect(allocations.BBBUSDT ?? 0).toBe(0);
  });

  it('splits the budget evenly when caps allow it', () => {
    const allocations = allocateBudget({
      positions,
      budget: 200,
      limits: { maxAssetSharePct: 100, maxAddPct: 100 },
      mode: 'equal',
    });

    expect(allocations.BTCUSDT).toBeCloseTo(100);
    expect(allocations.ETHUSDT).toBeCloseTo(100);
  });

  it('honors exclusions and clamps manual amounts to caps', () => {
    const allocations = allocateBudget({
      positions,
      budget: 200,
      limits: { maxAssetSharePct: 50, maxAddPct: 100 },
      mode: 'manual',
      excludedSymbols: ['ETHUSDT'],
      manualAllocations: { BTCUSDT: 500, ETHUSDT: 100 },
    });

    expect(allocations.BTCUSDT).toBe(100);
    expect(allocations.ETHUSDT ?? 0).toBe(0);
    const total = Object.values(allocations).reduce((sum, value) => sum + value, 0);
    expect(total).toBeLessThanOrEqual(200.000001);
  });

  it('never allocates into a profitable position', () => {
    const allocations = allocateBudget({
      positions,
      budget: 100,
      limits: { maxAssetSharePct: 100, maxAddPct: 100 },
      mode: 'manual',
      manualAllocations: { SOLUSDT: 100 },
    });

    expect(allocations.SOLUSDT ?? 0).toBe(0);
  });
});

describe('buildLadderLevels', () => {
  it('splits per-asset allocations across trigger levels', () => {
    const levels = buildLadderLevels(
      { BTCUSDT: 100, ETHUSDT: 200 },
      positions.slice(0, 2),
      [
        { dropPct: 0, sharePct: 50 },
        { dropPct: 10, sharePct: 25 },
        { dropPct: 20, sharePct: 25 },
      ],
    );

    expect(levels).toHaveLength(3);
    expect(levels[0].totalSpend).toBeCloseTo(150);
    expect(levels[1].totalSpend).toBeCloseTo(75);
    expect(levels[2].totalSpend).toBeCloseTo(75);
    expect(levels[0].assets[0].triggerPrice).toBe(80);
    expect(levels[1].assets[0].triggerPrice).toBeCloseTo(72);
    expect(levels[1].assets[0].quantity).toBeCloseTo(25 / 72);
  });

  it('normalizes shares that do not total 100', () => {
    const levels = buildLadderLevels(
      { BTCUSDT: 100 },
      positions.slice(0, 1),
      [
        { dropPct: 0, sharePct: 50 },
        { dropPct: 10, sharePct: 50 },
      ],
    );
    expect(levels[0].sharePct).toBe(50);
    expect(levels[0].totalSpend).toBe(50);
  });
});
