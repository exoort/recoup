import { useMemo, useState } from 'react';
import { ArrowRight, FileSpreadsheet, Sparkles } from 'lucide-react';
import type { ExitMode, PositionView, SellOrderView } from '../domain/types';
import type { MarketStatus } from '../hooks/useMarketPrices';
import { useI18n } from '../i18n';
import { CashCard } from './CashCard';
import { EmptyState } from './EmptyState';
import { PriceStatus } from './PriceStatus';
import { PositionsPanel } from './PositionsPanel';
import { ReadyToRecoupDialog } from './ReadyToRecoupDialog';
import { SellOrdersPanel } from './SellOrdersPanel';
import { SidebarNote } from './SidebarNote';
import { SummaryStrip } from './SummaryStrip';
import { TargetCard } from './TargetCard';

interface PortfolioViewProps {
  positions: PositionView[];
  sells: SellOrderView[];
  warnings: string[];
  hasTrades: boolean;
  targetPct: number;
  exitMode: ExitMode;
  onChangeTarget: (value: number) => void;
  onChangeExitMode: (value: ExitMode) => void;
  manualPrices: Record<string, number>;
  onSetManualPrice: (symbol: string, price: number | null) => void;
  onToggleBreakEvenLot: (lotId: string) => void;
  onClearBreakEvenLots: () => void;
  availableUsdt: number;
  reserveUsdt: number;
  deployableUsdt: number;
  marketStatus: MarketStatus;
  marketUpdatedAt: number | null;
  marketError: string | null;
  onRefreshPrices: () => void;
  onOpenPlan: () => void;
  onImport: () => void;
  onLoadDemo: () => void;
  demoLoading: boolean;
}

export function PortfolioView({
  positions,
  sells,
  warnings,
  hasTrades,
  targetPct,
  exitMode,
  onChangeTarget,
  onChangeExitMode,
  manualPrices,
  onSetManualPrice,
  onToggleBreakEvenLot,
  onClearBreakEvenLots,
  availableUsdt,
  reserveUsdt,
  deployableUsdt,
  marketStatus,
  marketUpdatedAt,
  marketError,
  onRefreshPrices,
  onOpenPlan,
  onImport,
  onLoadDemo,
  demoLoading,
}: PortfolioViewProps) {
  const { t, counted } = useI18n();
  const [readyOrdersOpen, setReadyOrdersOpen] = useState(false);

  const summary = useMemo(() => {
    const priced = positions.filter((position) => position.currentPrice !== null);
    const openCost = positions.reduce((sum, position) => sum + position.cost, 0);
    const pricedCost = priced.reduce((sum, position) => sum + position.cost, 0);
    const marketValue = priced.reduce(
      (sum, position) => sum + (position.currentValue ?? 0),
      0,
    );
    const pnl = priced.reduce((sum, position) => sum + (position.pnl ?? 0), 0);
    const pnlPct = pricedCost > 0 ? (pnl / pricedCost) * 100 : null;
    const readyCashOut = positions.reduce(
      (sum, position) => sum + position.readyCashOut,
      0,
    );
    const readyLotCount = positions.reduce(
      (sum, position) => sum + position.readyLotCount,
      0,
    );
    const readyAssetCount = positions.filter((position) => position.isReady).length;
    const breakEvenLotCount = positions.reduce(
      (sum, position) => sum + position.breakEvenLotCount,
      0,
    );
    const breakEvenReadyCount = positions.reduce(
      (sum, position) =>
        sum + position.lots.filter((lot) => lot.isBreakEven && lot.isReady).length,
      0,
    );

    return {
      openCost,
      marketValue: priced.length > 0 ? marketValue : null,
      pnl: priced.length > 0 ? pnl : null,
      pnlPct,
      readyCashOut,
      readyLotCount,
      readyAssetCount,
      breakEvenLotCount,
      breakEvenReadyCount,
      pricedCount: priced.length,
    };
  }, [positions]);

  const hasPositions = positions.length > 0;
  const totalLots = positions.reduce((sum, position) => sum + position.lotCount, 0);

  return (
    <div className="portfolio-view">
      <section className="page-intro portfolio-intro">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            {t('header.portfolio')} <span className="eyebrow-slash">/</span>{' '}
            {t('common.onlyUsdt')}
          </div>
          <h1>
            {t('portfolio.hero.line1')}
            <br /> {t('portfolio.hero.line2')}{' '}
            <em>{t('portfolio.hero.em')}</em>
          </h1>
          <p>
            {hasPositions
              ? t(
                  exitMode === 'profit'
                    ? 'portfolio.intro.positionsProfit'
                    : 'portfolio.intro.positions',
                  {
                    assets: counted('common.asset', positions.length),
                    orders: counted('common.buyOrder', totalLots),
                  },
                )
              : t('portfolio.intro.empty')}
          </p>
        </div>
        <div className="intro-side intro-side--right">
          <PriceStatus
            status={marketStatus}
            updatedAt={marketUpdatedAt}
            error={marketError}
            onRefresh={onRefreshPrices}
          />
          <span className="local-data-note">{t('portfolio.pricesEvery60')}</span>
        </div>
      </section>

      {!hasPositions ? (
        <>
          {hasTrades ? (
            <ClosedPositionsState onImport={onImport} warnings={warnings} />
          ) : (
            <EmptyState
              onImport={onImport}
              onLoadDemo={onLoadDemo}
              demoLoading={demoLoading}
            />
          )}
          {sells.length > 0 && <SellOrdersPanel sells={sells} />}
        </>
      ) : (
        <>
          <SummaryStrip
            positionCount={positions.length}
            pricedCount={summary.pricedCount}
            openCost={summary.openCost}
            marketValue={summary.marketValue}
            pnl={summary.pnl}
            pnlPct={summary.pnlPct}
            exitMode={exitMode}
            readyCashOut={summary.readyCashOut}
            readyLotCount={summary.readyLotCount}
            readyAssetCount={summary.readyAssetCount}
            breakEvenReadyCount={summary.breakEvenReadyCount}
            onOpenReadyOrders={() => setReadyOrdersOpen(true)}
          />

          <div className="dashboard-grid">
            <aside className="dashboard-sidebar">
              <TargetCard
                value={targetPct}
                exitMode={exitMode}
                onChange={onChangeTarget}
                onChangeExitMode={onChangeExitMode}
                readyLotCount={summary.readyLotCount}
                lotCount={totalLots}
                breakEvenLotCount={summary.breakEvenLotCount}
                onClearBreakEvenLots={onClearBreakEvenLots}
              />
              <CashCard
                available={availableUsdt}
                reserve={reserveUsdt}
                onOpenPlan={onOpenPlan}
              />
              <SidebarNote />
            </aside>

            <div className="dashboard-main">
              <PositionsPanel
                positions={positions}
                targetPct={targetPct}
                exitMode={exitMode}
                warnings={warnings}
                manualPrices={manualPrices}
                onSetManualPrice={onSetManualPrice}
                onToggleBreakEvenLot={onToggleBreakEvenLot}
                marketStatus={marketStatus}
                marketUpdatedAt={marketUpdatedAt}
                deployableUsdt={deployableUsdt}
                onOpenPlan={onOpenPlan}
              />
              {sells.length > 0 && <SellOrdersPanel sells={sells} />}
            </div>
          </div>
        </>
      )}

      {readyOrdersOpen && (
        <ReadyToRecoupDialog
          positions={positions}
          exitMode={exitMode}
          onClose={() => setReadyOrdersOpen(false)}
        />
      )}
    </div>
  );
}

function ClosedPositionsState({
  onImport,
  warnings,
}: {
  onImport: () => void;
  warnings: string[];
}) {
  const { t } = useI18n();

  return (
    <section className="closed-state">
      <span className="closed-icon">
        <FileSpreadsheet size={23} />
      </span>
      <div className="empty-eyebrow">
        <span>{t('portfolio.closed.kicker')}</span>
        <span className="empty-eyebrow-line" />
      </div>
      <h2>{t('portfolio.closed.title')}</h2>
      <p>{t('portfolio.closed.body')}</p>
      {warnings.length > 0 && (
        <div className="closed-warnings">
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      )}
      <div className="closed-actions">
        <button type="button" className="button button--ink" onClick={onImport}>
          {t('portfolio.closed.action')} <ArrowRight size={15} />
        </button>
        <span className="muted-meta">
          <Sparkles size={13} /> {t('portfolio.closed.meta')}
        </span>
      </div>
    </section>
  );
}
