import {
  splitSymbol,
  type ExitMode,
  type LotView,
  type OpenLot,
  type PositionView,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function validPrice(price: number | undefined): number | null {
  return typeof price === 'number' && Number.isFinite(price) && price > 0 ? price : null;
}

function sellQuantity(
  mode: ExitMode,
  quantity: number,
  cost: number,
  price: number,
): number {
  const costQuantity = price > 0 ? cost / price : 0;
  return mode === 'recover'
    ? Math.min(quantity, costQuantity)
    : Math.max(0, quantity - costQuantity);
}

function cashOutValue(mode: ExitMode, cost: number, quantity: number, price: number): number {
  return mode === 'recover' ? cost : Math.max(0, quantity * price - cost);
}

export function buildPositionViews(
  lots: OpenLot[],
  prices: Record<string, number>,
  targetGainPct: number,
  exitMode: ExitMode = 'recover',
  breakEvenLotIds: Iterable<string> = [],
): PositionView[] {
  const breakEven = new Set(breakEvenLotIds);
  const grouped = new Map<string, OpenLot[]>();
  lots.forEach((lot) => {
    const bucket = grouped.get(lot.symbol);
    if (bucket) bucket.push(lot);
    else grouped.set(lot.symbol, [lot]);
  });

  return Array.from(grouped.entries())
    .map(([symbol, symbolLots]) =>
      buildPosition(
        symbol,
        symbolLots,
        validPrice(prices[symbol]),
        targetGainPct,
        exitMode,
        breakEven,
      ),
    )
    .sort((left, right) => right.cost - left.cost || left.symbol.localeCompare(right.symbol));
}

function buildPosition(
  symbol: string,
  lots: OpenLot[],
  currentPrice: number | null,
  targetGainPct: number,
  exitMode: ExitMode,
  breakEvenLotIds: ReadonlySet<string>,
): PositionView {
  const safeTarget = Number.isFinite(targetGainPct) ? Math.max(0, targetGainPct) : 0;
  const quantity = lots.reduce((sum, lot) => sum + lot.remainingQty, 0);
  const cost = lots.reduce((sum, lot) => sum + lot.remainingCost, 0);
  const avgEntry = quantity > 0 ? cost / quantity : 0;
  const targetPrice = avgEntry * (1 + safeTarget / 100);
  const currentValue = currentPrice !== null ? quantity * currentPrice : null;
  const pnl = currentValue !== null ? currentValue - cost : null;
  const pnlPct = pnl !== null && cost > 0 ? (pnl / cost) * 100 : null;
  const gainPct =
    currentPrice !== null && avgEntry > 0 ? (currentPrice / avgEntry - 1) * 100 : null;

  const lotViews: LotView[] = [...lots]
    .sort((left, right) => right.openedAt - left.openedAt)
    .map((lot) => {
      const isBreakEven = breakEvenLotIds.has(lot.id);
      const lotExitMode: ExitMode = isBreakEven ? 'recover' : exitMode;
      const lotTargetPct = isBreakEven ? 0 : safeTarget;
      const entryPrice = lot.remainingCost / lot.remainingQty;
      const lotTargetPrice = entryPrice * (1 + lotTargetPct / 100);
      const lotGainPct =
        currentPrice !== null && entryPrice > 0 ? (currentPrice / entryPrice - 1) * 100 : null;
      const isReady = currentPrice !== null && currentPrice >= lotTargetPrice;
      const sellQtyAtCurrent =
        isReady && currentPrice !== null
          ? sellQuantity(lotExitMode, lot.remainingQty, lot.remainingCost, currentPrice)
          : null;
      const remainingQtyAtCurrent =
        sellQtyAtCurrent !== null ? Math.max(0, lot.remainingQty - sellQtyAtCurrent) : null;

      return {
        ...lot,
        isBreakEven,
        currentPrice,
        targetPrice: lotTargetPrice,
        gainPct: lotGainPct,
        isReady,
        requiredRisePct:
          currentPrice !== null && !isReady ? (lotTargetPrice / currentPrice - 1) * 100 : null,
        sellQtyAtCurrent,
        sellQtyAtTarget:
          lotTargetPrice > 0
            ? sellQuantity(lotExitMode, lot.remainingQty, lot.remainingCost, lotTargetPrice)
            : 0,
        cashOutAtCurrent:
          sellQtyAtCurrent !== null && currentPrice !== null
            ? cashOutValue(lotExitMode, lot.remainingCost, lot.remainingQty, currentPrice)
            : null,
        cashOutAtTarget:
          lotTargetPrice > 0
            ? cashOutValue(lotExitMode, lot.remainingCost, lot.remainingQty, lotTargetPrice)
            : 0,
        remainingQtyAtCurrent,
        remainingValueAtCurrent:
          remainingQtyAtCurrent !== null && currentPrice !== null
            ? remainingQtyAtCurrent * currentPrice
            : null,
      };
    });

  const readyLots = lotViews.filter((lot) => lot.isReady);
  const readyCost = readyLots.reduce((sum, lot) => sum + lot.remainingCost, 0);
  const targetProgressPct = cost > 0 ? clamp((readyCost / cost) * 100, 0, 100) : 0;
  const fallbackPair = splitSymbol(symbol);

  return {
    symbol,
    baseAsset: lots[0]?.baseAsset ?? fallbackPair?.baseAsset ?? symbol,
    quoteAsset: lots[0]?.quoteAsset ?? fallbackPair?.quoteAsset ?? 'USDT',
    quantity,
    cost,
    avgEntry,
    currentPrice,
    targetPrice,
    gainPct,
    pnl,
    pnlPct,
    currentValue,
    targetProgressPct,
    readyLotCount: readyLots.length,
    breakEvenLotCount: lotViews.filter((lot) => lot.isBreakEven).length,
    lotCount: lotViews.length,
    isReady: readyLots.length > 0,
    readyCost,
    readyCashOut: readyLots.reduce((sum, lot) => sum + (lot.cashOutAtCurrent ?? 0), 0),
    readySellQty: readyLots.reduce((sum, lot) => sum + (lot.sellQtyAtCurrent ?? 0), 0),
    lots: lotViews,
  };
}
