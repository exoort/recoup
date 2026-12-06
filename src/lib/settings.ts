import type { AllocationMode, ExitMode, LadderTranche } from '../domain/types';
import { clampNumber } from '../domain/format';

export interface AppSettings {
  profitTargetPct: number;
  exitMode: ExitMode;
  availableUsdt: number;
  reserveUsdt: number;
  maxAssetSharePct: number;
  maxAddPct: number;
  allocationMode: AllocationMode;
  excludedSymbols: string[];
  manualAllocations: Record<string, number>;
  ladderEnabled: boolean;
  ladderTranches: LadderTranche[];
  manualPrices: Record<string, number>;
  breakEvenLotIds: string[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  profitTargetPct: 20,
  exitMode: 'recover',
  availableUsdt: 0,
  reserveUsdt: 0,
  maxAssetSharePct: 35,
  maxAddPct: 50,
  allocationMode: 'balanced',
  excludedSymbols: [],
  manualAllocations: {},
  ladderEnabled: false,
  ladderTranches: [
    { dropPct: 0, sharePct: 40 },
    { dropPct: 10, sharePct: 30 },
    { dropPct: 20, sharePct: 30 },
  ],
  manualPrices: {},
  breakEvenLotIds: [],
};

const ALLOCATION_MODES: AllocationMode[] = ['balanced', 'deepest', 'equal', 'manual'];
const EXIT_MODES: ExitMode[] = ['recover', 'profit'];

function asNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? clampNumber(value, min, max)
    : fallback;
}

function asRecordOfNumbers(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= 0,
    ),
  );
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value.filter(
        (item): item is string => typeof item === 'string' && item.length > 0,
      ),
    ),
  );
}

function normalizeTranches(value: unknown): LadderTranche[] {
  if (!Array.isArray(value) || value.length === 0) return DEFAULT_SETTINGS.ladderTranches;

  return value
    .map((tranche, index) => {
      if (!tranche || typeof tranche !== 'object') return null;
      const row = tranche as Record<string, unknown>;
      return {
        dropPct:
          index === 0
            ? 0
            : asNumber(row.dropPct, DEFAULT_SETTINGS.ladderTranches[index]?.dropPct ?? 0, 0, 95),
        sharePct: asNumber(
          row.sharePct,
          DEFAULT_SETTINGS.ladderTranches[index]?.sharePct ?? 0,
          0,
          100,
        ),
      };
    })
    .filter((tranche): tranche is LadderTranche => Boolean(tranche))
    .slice(0, 4);
}

export function normalizeSettings(value: unknown): AppSettings {
  if (!value || typeof value !== 'object') return DEFAULT_SETTINGS;
  const raw = value as Record<string, unknown>;
  const mode = ALLOCATION_MODES.includes(raw.allocationMode as AllocationMode)
    ? (raw.allocationMode as AllocationMode)
    : DEFAULT_SETTINGS.allocationMode;
  const exitMode = EXIT_MODES.includes(raw.exitMode as ExitMode)
    ? (raw.exitMode as ExitMode)
    : DEFAULT_SETTINGS.exitMode;
  const availableUsdt = asNumber(raw.availableUsdt, 0, 0, 1_000_000_000_000);
  const reserveUsdt = Math.min(
    availableUsdt,
    asNumber(raw.reserveUsdt, 0, 0, 1_000_000_000_000),
  );

  return {
    profitTargetPct: asNumber(raw.profitTargetPct, DEFAULT_SETTINGS.profitTargetPct, 0, 500),
    exitMode,
    availableUsdt,
    reserveUsdt,
    maxAssetSharePct: asNumber(
      raw.maxAssetSharePct,
      DEFAULT_SETTINGS.maxAssetSharePct,
      1,
      100,
    ),
    maxAddPct: asNumber(raw.maxAddPct, DEFAULT_SETTINGS.maxAddPct, 1, 500),
    allocationMode: mode,
    excludedSymbols: Array.isArray(raw.excludedSymbols)
      ? raw.excludedSymbols.filter((symbol): symbol is string => typeof symbol === 'string')
      : [],
    manualAllocations: asRecordOfNumbers(raw.manualAllocations),
    ladderEnabled: Boolean(raw.ladderEnabled),
    ladderTranches: normalizeTranches(raw.ladderTranches),
    manualPrices: Object.fromEntries(
      Object.entries(asRecordOfNumbers(raw.manualPrices)).filter(([, price]) => price > 0),
    ),
    breakEvenLotIds: asStringList(raw.breakEvenLotIds),
  };
}
