import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  ChevronRight,
  Coins,
  Sparkles,
  WalletCards,
} from 'lucide-react';
import type { ExitMode } from '../domain/types';
import { useI18n } from '../i18n';

interface SummaryStripProps {
  positionCount: number;
  pricedCount: number;
  openCost: number;
  marketValue: number | null;
  pnl: number | null;
  pnlPct: number | null;
  exitMode: ExitMode;
  readyCashOut: number;
  readyLotCount: number;
  readyAssetCount: number;
  breakEvenReadyCount: number;
  onOpenReadyOrders: () => void;
}

export function SummaryStrip({
  positionCount,
  pricedCount,
  openCost,
  marketValue,
  pnl,
  pnlPct,
  exitMode,
  readyCashOut,
  readyLotCount,
  readyAssetCount,
  breakEvenReadyCount,
  onOpenReadyOrders,
}: SummaryStripProps) {
  const { t, counted, formatPercent, formatUsdt, formatUsdtSigned } = useI18n();
  const isProfit = (pnl ?? 0) >= 0;
  const allPriced = pricedCount === positionCount;
  const readyLabel =
    exitMode === 'profit' && breakEvenReadyCount > 0
      ? t('summary.readyMixed')
      : t(exitMode === 'profit' ? 'summary.readyForProfit' : 'summary.readyToRecoup');

  return (
    <section className="summary-strip" aria-label={t('summary.aria')}>
      <div className="metric">
        <div className="metric-heading">
          <Coins size={15} />
          {t('summary.openCost')}
        </div>
        <div className="metric-value">{formatUsdt(openCost)}</div>
        <div className="metric-foot">
          {t('summary.openPositions', {
            positions: counted('common.position', positionCount),
          })}
        </div>
      </div>

      <div className="metric">
        <div className="metric-heading">
          <WalletCards size={15} />
          {t('summary.currentValue')}
        </div>
        <div className="metric-value">{formatUsdt(marketValue)}</div>
        <div className="metric-foot">
          {allPriced
            ? t('summary.liveMarket')
            : t('summary.pricedOf', { priced: pricedCount, total: positionCount })}
        </div>
      </div>

      <div className="metric">
        <div className="metric-heading">
          <Banknote size={15} />
          {t('summary.unrealizedPnl')}
        </div>
        <div className={`metric-value ${pnl === null ? '' : isProfit ? 'text-positive' : 'text-negative'}`}>
          <span className="metric-trend">
            {pnl === null ? null : isProfit ? (
              <ArrowUpRight size={23} />
            ) : (
              <ArrowDownRight size={23} />
            )}
          </span>
          {pnl === null ? '—' : formatUsdtSigned(pnl)}
        </div>
        <div className={`metric-foot ${pnl === null ? '' : isProfit ? 'text-positive' : 'text-negative'}`}>
          {pnlPct === null
            ? t('summary.waitingForPrices')
            : t(allPriced ? 'summary.pnlOnOpenCost' : 'summary.pnlOnPricedCost', {
                percent: formatPercent(pnlPct),
              })}
        </div>
      </div>

      <button
        type="button"
        className="metric metric--ready metric--ready-button"
        onClick={onOpenReadyOrders}
        aria-haspopup="dialog"
        title={t(
          exitMode !== 'profit'
            ? 'recoup.openHint'
            : breakEvenReadyCount > 0
              ? 'recoup.openHintMixed'
              : 'recoup.openHintProfit',
        )}
      >
        <span className="metric-heading">
          <Sparkles size={15} />
          {readyLabel}
          <ChevronRight size={15} className="metric-open-icon" aria-hidden="true" />
        </span>
        <span className="metric-value">{formatUsdt(readyCashOut)}</span>
        <span className="metric-foot">
          {readyLotCount > 0
            ? breakEvenReadyCount > 0
              ? t('summary.readyFootFixes', {
                  orders: readyLotCount,
                  assets: readyAssetCount,
                  fixes: breakEvenReadyCount,
                })
              : t('summary.readyFoot', {
                  orders: readyLotCount,
                  assets: readyAssetCount,
                })
            : t('summary.noneAtTarget')}
        </span>
      </button>
    </section>
  );
}
