import {
  formatNumber,
  plural,
  translate,
  type Language,
} from '../i18n/core';
import type {
  OpenLot,
  PortfolioBuild,
  SellOrderView,
  Trade,
} from './types';

const EPSILON = 1e-12;

export function buildOpenLots(
  trades: Trade[],
  language: Language = 'en',
): PortfolioBuild {
  const sorted = [...trades].sort(
    (left, right) => left.tradedAt - right.tradedAt || left.id.localeCompare(right.id),
  );
  const openLots: OpenLot[] = [];
  const sells: SellOrderView[] = [];
  const unmatchedSells = new Map<string, { quantity: number; baseAsset: string }>();
  let skippedBuys = 0;

  sorted.forEach((trade) => {
    if (trade.side === 'BUY') {
      const feeCoin = trade.feeCoin.toUpperCase();
      const baseFee = feeCoin === trade.baseAsset.toUpperCase() ? Math.max(0, trade.fee) : 0;
      const quoteFee = feeCoin === trade.quoteAsset.toUpperCase() ? Math.max(0, trade.fee) : 0;
      const netQuantity = trade.quantity - baseFee;
      const cost = trade.total + quoteFee;

      if (netQuantity <= 0 || cost <= 0) {
        skippedBuys += 1;
        return;
      }

      openLots.push({
        id: `lot_${trade.id}`,
        sourceTradeId: trade.id,
        symbol: trade.symbol,
        baseAsset: trade.baseAsset,
        quoteAsset: trade.quoteAsset,
        openedAt: trade.tradedAt,
        originalQty: netQuantity,
        remainingQty: netQuantity,
        remainingCost: cost,
        originalCost: cost,
        partialSold: false,
      });
      return;
    }

    let toSell = trade.quantity;
    if (toSell <= 0) return;

    let matchedQty = 0;
    let matchedCost = 0;

    for (const lot of openLots) {
      if (toSell <= EPSILON) break;
      if (lot.symbol !== trade.symbol || lot.remainingQty <= EPSILON) continue;

      const consumed = Math.min(toSell, lot.remainingQty);
      const costReduction = lot.remainingCost * (consumed / lot.remainingQty);

      lot.remainingQty -= consumed;
      lot.remainingCost -= costReduction;
      lot.partialSold = true;
      toSell -= consumed;
      matchedQty += consumed;
      matchedCost += costReduction;

      if (lot.remainingQty <= EPSILON) {
        lot.remainingQty = 0;
        lot.remainingCost = 0;
      }
    }

    const feeCoin = trade.feeCoin.toUpperCase();
    const quoteFee = feeCoin === trade.quoteAsset.toUpperCase() ? Math.max(0, trade.fee) : 0;
    const baseFee = feeCoin === trade.baseAsset.toUpperCase() ? Math.max(0, trade.fee) : 0;
    const netProceeds = Math.max(
      0,
      trade.total - quoteFee - baseFee * trade.price,
    );
    const unmatchedQty = Math.max(0, toSell);
    const matchedProceeds =
      trade.quantity > 0 ? netProceeds * (matchedQty / trade.quantity) : 0;

    sells.push({
      id: `sell_${trade.id}`,
      sourceTradeId: trade.id,
      symbol: trade.symbol,
      baseAsset: trade.baseAsset,
      quoteAsset: trade.quoteAsset,
      soldAt: trade.tradedAt,
      quantity: trade.quantity,
      price: trade.price,
      grossProceeds: trade.total,
      netProceeds,
      fee: trade.fee,
      feeCoin: trade.feeCoin,
      matchedQty,
      unmatchedQty,
      matchedCost,
      realizedPnl: matchedQty > EPSILON ? matchedProceeds - matchedCost : null,
    });

    if (unmatchedQty > EPSILON) {
      const current = unmatchedSells.get(trade.symbol) ?? {
        quantity: 0,
        baseAsset: trade.baseAsset,
      };
      current.quantity += unmatchedQty;
      unmatchedSells.set(trade.symbol, current);
    }
  });

  const warnings: string[] = [];
  unmatchedSells.forEach(({ quantity, baseAsset }, symbol) => {
    warnings.push(
      translate(language, 'warning.unmatchedSell', {
        asset: baseAsset,
        symbol,
        quantity: formatNumber(language, quantity, {
          maximumFractionDigits: 8,
        }),
      }),
    );
  });
  if (skippedBuys > 0) {
    warnings.push(plural(language, 'warning.skippedBuys', skippedBuys));
  }

  return {
    lots: openLots.filter((lot) => lot.remainingQty > EPSILON && lot.remainingCost > 0),
    sells,
    warnings,
    totalTrades: trades.length,
  };
}
