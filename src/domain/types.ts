export type TradeSide = 'BUY' | 'SELL';
export type TradeSourceType = 'order-history' | 'trade-history' | 'csv' | 'demo';
export type ExitMode = 'recover' | 'profit';

export const SUPPORTED_QUOTES = ['USDT', 'USDC'] as const;
export type SupportedQuote = (typeof SUPPORTED_QUOTES)[number];

export function splitSymbol(
  value: string,
): { baseAsset: string; quoteAsset: SupportedQuote } | null {
  const symbol = value.trim().toUpperCase();
  for (const quoteAsset of SUPPORTED_QUOTES) {
    if (!symbol.endsWith(quoteAsset)) continue;
    const baseAsset = symbol.slice(0, -quoteAsset.length);
    if (baseAsset && baseAsset !== quoteAsset) return { baseAsset, quoteAsset };
  }
  return null;
}

export interface Trade {
  id: string;
  orderId?: string;
  tradedAt: number;
  symbol: string;
  baseAsset: string;
  quoteAsset: SupportedQuote;
  side: TradeSide;
  price: number;
  quantity: number;
  total: number;
  fee: number;
  feeCoin: string;
  sourceFile?: string;
  sourceType?: TradeSourceType;
}

export interface CsvTradeSummary {
  fileName: string;
  format: 'Binance order history' | 'Binance trade history' | 'CSV';
  totalRows: number;
  acceptedRows: number;
  skippedRows: number;
  buyRows: number;
  sellRows: number;
  markets: string[];
  dateFrom: number | null;
  dateTo: number | null;
  warnings: string[];
}

export interface CsvImportResult {
  trades: Trade[];
  summary: CsvTradeSummary;
}

export interface OpenLot {
  id: string;
  sourceTradeId: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  openedAt: number;
  originalQty: number;
  remainingQty: number;
  remainingCost: number;
  originalCost: number;
  partialSold: boolean;
}

export interface SellOrderView {
  id: string;
  sourceTradeId: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  soldAt: number;
  quantity: number;
  price: number;
  grossProceeds: number;
  netProceeds: number;
  fee: number;
  feeCoin: string;
  matchedQty: number;
  unmatchedQty: number;
  matchedCost: number;
  realizedPnl: number | null;
}

export interface PortfolioBuild {
  lots: OpenLot[];
  sells: SellOrderView[];
  warnings: string[];
  totalTrades: number;
}

export interface LotView extends OpenLot {
  currentPrice: number | null;
  targetPrice: number;
  gainPct: number | null;
  isBreakEven: boolean;
  isReady: boolean;
  requiredRisePct: number | null;
  sellQtyAtCurrent: number | null;
  sellQtyAtTarget: number;
  cashOutAtCurrent: number | null;
  cashOutAtTarget: number;
  remainingQtyAtCurrent: number | null;
  remainingValueAtCurrent: number | null;
}

export interface PositionView {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  quantity: number;
  cost: number;
  avgEntry: number;
  currentPrice: number | null;
  targetPrice: number;
  gainPct: number | null;
  pnl: number | null;
  pnlPct: number | null;
  currentValue: number | null;
  targetProgressPct: number;
  readyLotCount: number;
  breakEvenLotCount: number;
  lotCount: number;
  isReady: boolean;
  readyCost: number;
  readyCashOut: number;
  readySellQty: number;
  lots: LotView[];
}

export type AllocationMode = 'balanced' | 'deepest' | 'equal' | 'manual';

export interface PlannerLimits {
  maxAssetSharePct: number;
  maxAddPct: number;
}

export interface PlannerPosition {
  symbol: string;
  avgEntry: number;
  currentPrice: number;
  quantity: number;
  cost: number;
}

export interface PlannerRequest {
  positions: PlannerPosition[];
  budget: number;
  limits: PlannerLimits;
  mode: AllocationMode;
  excludedSymbols?: string[];
  manualAllocations?: Record<string, number>;
}

export interface ProjectedPosition {
  spend: number;
  boughtQty: number;
  newQuantity: number;
  newCost: number;
  newAvgEntry: number;
  newLossPct: number;
  avgReductionPct: number;
}

export interface LadderTranche {
  dropPct: number;
  sharePct: number;
}
