import { translate, type Language } from '../i18n/core';
import type {
  LadderTranche,
  OpenLot,
  PlannerLimits,
  PlannerPosition,
  PlannerRequest,
  ProjectedPosition,
} from './types';

const EPSILON = 1e-9;

export interface LadderAssetLevel {
  symbol: string;
  spend: number;
  quantity: number;
  triggerPrice: number;
}

export interface LadderLevel {
  dropPct: number;
  sharePct: number;
  totalSpend: number;
  assets: LadderAssetLevel[];
}

export interface TargetBuyResult {
  valid: boolean;
  reason?: string;
  quantity: number;
  cost: number;
  newAvgEntry: number;
}

export interface TargetBuyInput {
  avgEntry: number;
  currentPrice: number;
  quantity: number;
  targetAverage: number;
}

export interface BreakEvenOrdersInput {
  currentPrice: number;
  quantity: number;
  cost: number;
  sellPrice: number;
}

export interface BreakEvenOrdersResult {
  valid: boolean;
  reason?: string;
  buyRequired: boolean;
  buyQuantity: number;
  buyCost: number;
  sellQuantity: number;
  sellPrice: number;
  sellProceeds: number;
  newAvgEntry: number;
  pnlAtSell: number;
  requiredRisePct: number;
}

export interface BreakEvenSellDeal {
  id: string;
  isNew: boolean;
  openedAt: number | null;
  quantity: number;
  entryPrice: number;
  cost: number;
  proceeds: number;
  pnl: number;
  pnlPct: number;
  partialSold: boolean;
}

function isLosingPosition(position: PlannerPosition): boolean {
  return (
    position.currentPrice > 0 &&
    position.avgEntry > 0 &&
    position.quantity > 0 &&
    position.cost > 0 &&
    position.currentPrice < position.avgEntry
  );
}

export function calculateDeployable(available: number, reserve: number): number {
  if (!Number.isFinite(available) || available <= 0) return 0;
  const safeReserve = Number.isFinite(reserve) && reserve > 0 ? reserve : 0;
  return Math.max(0, available - safeReserve);
}

export function getPositionCap(
  cost: number,
  budget: number,
  limits: PlannerLimits,
): number {
  if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(budget) || budget <= 0) return 0;
  const shareCap = budget * Math.max(0, limits.maxAssetSharePct) / 100;
  const positionCap = cost * Math.max(0, limits.maxAddPct) / 100;
  return Math.max(0, Math.min(shareCap, positionCap));
}

export function calculateTargetAverageBuy(
  input: TargetBuyInput,
  language: Language = 'en',
): TargetBuyResult {
  const { avgEntry, currentPrice, quantity, targetAverage } = input;
  const invalid = (reason: string): TargetBuyResult => ({
    valid: false,
    reason,
    quantity: 0,
    cost: 0,
    newAvgEntry: avgEntry,
  });

  if (
    !Number.isFinite(avgEntry) ||
    !Number.isFinite(currentPrice) ||
    !Number.isFinite(quantity) ||
    !Number.isFinite(targetAverage) ||
    avgEntry <= 0 ||
    currentPrice <= 0 ||
    quantity <= 0
  ) {
    return invalid(translate(language, 'planner.error.invalid'));
  }

  if (currentPrice >= avgEntry) {
    return invalid(translate(language, 'planner.error.notBelowAverage'));
  }

  if (targetAverage <= currentPrice) {
    return invalid(translate(language, 'planner.error.targetAboveMarket'));
  }

  if (targetAverage >= avgEntry) {
    return invalid(translate(language, 'planner.error.targetBelowAverage'));
  }

  const buyQuantity = quantity * (avgEntry - targetAverage) / (targetAverage - currentPrice);
  const cost = buyQuantity * currentPrice;

  return {
    valid: Number.isFinite(buyQuantity) && buyQuantity > 0 && Number.isFinite(cost),
    quantity: Number.isFinite(buyQuantity) && buyQuantity > 0 ? buyQuantity : 0,
    cost: Number.isFinite(cost) && cost > 0 ? cost : 0,
    newAvgEntry: targetAverage,
  };
}

export function calculateBreakEvenOrders(
  input: BreakEvenOrdersInput,
  language: Language = 'en',
): BreakEvenOrdersResult {
  const { currentPrice, quantity, cost, sellPrice } = input;
  const invalid = (reason: string): BreakEvenOrdersResult => ({
    valid: false,
    reason,
    buyRequired: false,
    buyQuantity: 0,
    buyCost: 0,
    sellQuantity: 0,
    sellPrice: 0,
    sellProceeds: 0,
    newAvgEntry: 0,
    pnlAtSell: 0,
    requiredRisePct: 0,
  });

  if (
    !Number.isFinite(currentPrice) ||
    currentPrice <= 0 ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(cost) ||
    cost <= 0 ||
    !Number.isFinite(sellPrice) ||
    sellPrice <= 0
  ) {
    return invalid(translate(language, 'planner.error.invalid'));
  }

  const avgEntry = cost / quantity;
  if (currentPrice >= avgEntry) {
    return invalid(translate(language, 'planner.error.notBelowAverage'));
  }

  if (sellPrice <= currentPrice) {
    return invalid(translate(language, 'planner.error.sellAboveMarket'));
  }

  const requiredRisePct = (sellPrice / currentPrice - 1) * 100;

  // At or above the current average, the position already returns its cost.
  if (sellPrice >= avgEntry) {
    const sellProceeds = quantity * sellPrice;
    return {
      valid: true,
      buyRequired: false,
      buyQuantity: 0,
      buyCost: 0,
      sellQuantity: quantity,
      sellPrice,
      sellProceeds,
      newAvgEntry: avgEntry,
      pnlAtSell: sellProceeds - cost,
      requiredRisePct,
    };
  }

  // Add enough crypto at the market price to pull the break-even price down to
  // the chosen sell price: q = (C - Q * T) / (T - P).
  const buyQuantity = (cost - quantity * sellPrice) / (sellPrice - currentPrice);
  const buyCost = buyQuantity * currentPrice;
  const sellQuantity = quantity + buyQuantity;
  const totalCost = cost + buyCost;
  const sellProceeds = sellQuantity * sellPrice;
  const newAvgEntry = sellQuantity > 0 ? totalCost / sellQuantity : 0;

  if (
    !Number.isFinite(buyQuantity) ||
    buyQuantity <= 0 ||
    !Number.isFinite(buyCost) ||
    !Number.isFinite(sellQuantity) ||
    !Number.isFinite(sellProceeds)
  ) {
    return invalid(translate(language, 'planner.error.invalid'));
  }

  return {
    valid: true,
    buyRequired: true,
    buyQuantity,
    buyCost,
    sellQuantity,
    sellPrice,
    sellProceeds,
    newAvgEntry,
    pnlAtSell: sellProceeds - totalCost,
    requiredRisePct,
  };
}

export function buildBreakEvenSellDeals(
  lots: OpenLot[],
  sellPrice: number,
  plannedBuyQuantity: number,
  plannedBuyCost: number,
): BreakEvenSellDeal[] {
  const deals: BreakEvenSellDeal[] = [...lots]
    .sort((left, right) => left.openedAt - right.openedAt)
    .map((lot) => {
      const proceeds = lot.remainingQty * sellPrice;
      const pnl = proceeds - lot.remainingCost;
      return {
        id: lot.id,
        isNew: false,
        openedAt: lot.openedAt,
        quantity: lot.remainingQty,
        entryPrice:
          lot.remainingQty > 0 ? lot.remainingCost / lot.remainingQty : 0,
        cost: lot.remainingCost,
        proceeds,
        pnl,
        pnlPct: lot.remainingCost > 0 ? (pnl / lot.remainingCost) * 100 : 0,
        partialSold: lot.partialSold,
      };
    });

  if (
    Number.isFinite(plannedBuyQuantity) &&
    plannedBuyQuantity > 0 &&
    Number.isFinite(plannedBuyCost) &&
    plannedBuyCost > 0
  ) {
    const proceeds = plannedBuyQuantity * sellPrice;
    const pnl = proceeds - plannedBuyCost;
    deals.push({
      id: 'planned-buy',
      isNew: true,
      openedAt: null,
      quantity: plannedBuyQuantity,
      entryPrice: plannedBuyCost / plannedBuyQuantity,
      cost: plannedBuyCost,
      proceeds,
      pnl,
      pnlPct: (pnl / plannedBuyCost) * 100,
      partialSold: false,
    });
  }

  return deals;
}

export function projectPosition(
  position: Pick<PlannerPosition, 'avgEntry' | 'currentPrice' | 'quantity' | 'cost'>,
  spend: number,
): ProjectedPosition {
  const safeSpend = Math.max(0, Number.isFinite(spend) ? spend : 0);
  const boughtQty = position.currentPrice > 0 ? safeSpend / position.currentPrice : 0;
  const newQuantity = position.quantity + boughtQty;
  const newCost = position.cost + safeSpend;
  const newAvgEntry = newQuantity > 0 ? newCost / newQuantity : 0;
  const newPnL = newQuantity * position.currentPrice - newCost;
  const newLossPct = newCost > 0 ? (newPnL / newCost) * 100 : 0;
  const avgReductionPct =
    position.avgEntry > 0 ? ((position.avgEntry - newAvgEntry) / position.avgEntry) * 100 : 0;

  return {
    spend: safeSpend,
    boughtQty,
    newQuantity,
    newCost,
    newAvgEntry,
    newLossPct,
    avgReductionPct,
  };
}

interface EligiblePosition {
  position: PlannerPosition;
  cap: number;
  lossDollar: number;
  currentValue: number;
}

function prepareEligiblePositions(request: PlannerRequest): EligiblePosition[] {
  const excluded = new Set(request.excludedSymbols ?? []);
  return request.positions
    .filter((position) => isLosingPosition(position) && !excluded.has(position.symbol))
    .map((position) => ({
      position,
      cap: getPositionCap(position.cost, request.budget, request.limits),
      lossDollar: position.cost - position.quantity * position.currentPrice,
      currentValue: position.quantity * position.currentPrice,
    }))
    .filter((item) => item.cap > EPSILON && item.lossDollar > EPSILON);
}

export function allocateBudget(request: PlannerRequest): Record<string, number> {
  const budget = Math.max(0, Number.isFinite(request.budget) ? request.budget : 0);
  const allocations: Record<string, number> = {};
  if (budget <= EPSILON) return allocations;

  const eligible = prepareEligiblePositions(request);
  if (eligible.length === 0) return allocations;

  if (request.mode === 'manual') {
    const requested = eligible.map((item) => {
      const amount = Math.max(0, request.manualAllocations?.[item.position.symbol] ?? 0);
      return {
        symbol: item.position.symbol,
        amount: Math.min(amount, item.cap),
      };
    });
    const requestedTotal = requested.reduce((sum, item) => sum + item.amount, 0);
    const scale = requestedTotal > budget ? budget / requestedTotal : 1;

    requested.forEach((item) => {
      const amount = item.amount * scale;
      if (amount > EPSILON) allocations[item.symbol] = amount;
    });
    return allocations;
  }

  if (request.mode === 'deepest') {
    let remaining = budget;
    const sorted = [...eligible].sort((left, right) => {
      const leftLoss = (left.position.avgEntry - left.position.currentPrice) / left.position.currentPrice;
      const rightLoss = (right.position.avgEntry - right.position.currentPrice) / right.position.currentPrice;
      return rightLoss - leftLoss;
    });

    sorted.forEach((item) => {
      if (remaining <= EPSILON) return;
      const amount = Math.min(item.cap, remaining);
      if (amount > EPSILON) {
        allocations[item.position.symbol] = amount;
        remaining -= amount;
      }
    });
    return allocations;
  }

  if (request.mode === 'equal') {
    let remaining = budget;
    let active = [...eligible];

    while (remaining > EPSILON && active.length > 0) {
      const share = remaining / active.length;
      let progressed = false;

      for (const item of active) {
        if (remaining <= EPSILON) break;
        const current = allocations[item.position.symbol] ?? 0;
        const add = Math.min(share, item.cap - current, remaining);
        if (add > EPSILON) {
          allocations[item.position.symbol] = current + add;
          remaining -= add;
          progressed = true;
        }
      }

      active = active.filter(
        (item) => item.cap - (allocations[item.position.symbol] ?? 0) > EPSILON,
      );
      if (!progressed) break;
    }
    return allocations;
  }

  // Balanced recovery: give each next slice to the position where it produces the
  // largest cost-weighted reduction in the distance to break-even. The marginal
  // benefit declines as more cash is assigned to the same position.
  let remaining = budget;
  const totalCap = eligible.reduce((sum, item) => sum + item.cap, 0);
  const step = Math.max(0.01, Math.min(budget / 600, totalCap / 120));

  for (let iteration = 0; iteration < 1500 && remaining > EPSILON; iteration += 1) {
    let best: EligiblePosition | null = null;
    let bestUtility = -1;

    for (const item of eligible) {
      const allocated = allocations[item.position.symbol] ?? 0;
      if (item.cap - allocated <= EPSILON) continue;
      const utility =
        (item.position.cost * item.lossDollar) /
        Math.pow(item.currentValue + allocated, 2);
      if (utility > bestUtility) {
        bestUtility = utility;
        best = item;
      }
    }

    if (!best) break;
    const allocated = allocations[best.position.symbol] ?? 0;
    const amount = Math.min(step, best.cap - allocated, remaining);
    if (amount <= EPSILON) break;
    allocations[best.position.symbol] = allocated + amount;
    remaining -= amount;
  }

  // Fill tiny remnants where caps allow, without exceeding the budget.
  if (remaining > EPSILON) {
    const availablePositions = eligible.filter(
      (item) => item.cap - (allocations[item.position.symbol] ?? 0) > EPSILON,
    );
    if (availablePositions.length > 0) {
      const symbol = availablePositions[0].position.symbol;
      const current = allocations[symbol] ?? 0;
      const add = Math.min(remaining, availablePositions[0].cap - current);
      if (add > 0) allocations[symbol] = current + add;
    }
  }

  return allocations;
}

export function buildLadderLevels(
  allocations: Record<string, number>,
  positions: PlannerPosition[],
  tranches: LadderTranche[],
): LadderLevel[] {
  const validTranches = tranches.filter(
    (tranche) =>
      Number.isFinite(tranche.dropPct) &&
      Number.isFinite(tranche.sharePct) &&
      tranche.dropPct >= 0 &&
      tranche.dropPct < 100 &&
      tranche.sharePct > 0,
  );
  const totalShares = validTranches.reduce((sum, tranche) => sum + tranche.sharePct, 0);
  if (totalShares <= 0) return [];

  return validTranches.map((tranche) => {
    const normalizedShare = (tranche.sharePct / totalShares) * 100;
    const assets: LadderAssetLevel[] = [];

    positions.forEach((position) => {
      const allocation = allocations[position.symbol] ?? 0;
      if (allocation <= EPSILON) return;
      const spend = allocation * (normalizedShare / 100);
      const triggerPrice = position.currentPrice * (1 - tranche.dropPct / 100);
      if (spend <= EPSILON || triggerPrice <= 0) return;
      assets.push({
        symbol: position.symbol,
        spend,
        quantity: spend / triggerPrice,
        triggerPrice,
      });
    });

    return {
      dropPct: tranche.dropPct,
      sharePct: normalizedShare,
      totalSpend: assets.reduce((sum, asset) => sum + asset.spend, 0),
      assets,
    };
  });
}
