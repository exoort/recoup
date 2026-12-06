import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import type { ExitMode, LotView, PositionView } from '../domain/types';
import type { MarketStatus } from '../hooks/useMarketPrices';
import { useI18n } from '../i18n';
import { getAssetMetadata } from '../lib/assets';
import { AssetAvatar } from './AssetAvatar';
import { AverageDownCalculator } from './AverageDownCalculator';

interface PositionsPanelProps {
  positions: PositionView[];
  targetPct: number;
  exitMode: ExitMode;
  warnings: string[];
  manualPrices: Record<string, number>;
  onSetManualPrice: (symbol: string, price: number | null) => void;
  onToggleBreakEvenLot: (lotId: string) => void;
  marketStatus: MarketStatus;
  marketUpdatedAt: number | null;
  deployableUsdt: number;
  onOpenPlan: () => void;
}

export function PositionsPanel({
  positions,
  targetPct,
  exitMode,
  warnings,
  manualPrices,
  onSetManualPrice,
  onToggleBreakEvenLot,
  marketStatus,
  marketUpdatedAt,
  deployableUsdt,
  onOpenPlan,
}: PositionsPanelProps) {
  const {
    t,
    counted,
    formatPercent,
    formatPrice,
    formatQuantity,
    formatUsdt,
    formatUsdtSigned,
  } = useI18n();
  const [expanded, setExpanded] = useState<string | null>(positions[0]?.symbol ?? null);

  useEffect(() => {
    if (expanded && !positions.some((position) => position.symbol === expanded)) {
      setExpanded(positions[0]?.symbol ?? null);
    }
  }, [expanded, positions]);

  const totalLots = positions.reduce((sum, position) => sum + position.lotCount, 0);
  const allPricesMissing = positions.every((position) => position.currentPrice === null);
  const isProfitMode = exitMode === 'profit';

  return (
    <section className="positions-panel">
      <div className="section-heading">
        <div>
          <div className="section-kicker">{t('positions.kicker')}</div>
          <h2>
            {t('positions.title')} <span className="section-count">{positions.length}</span>
          </h2>
        </div>
        <div className="section-meta">
          {t('positions.meta', {
            assets: counted('common.asset', positions.length),
            orders: counted('common.buyOrder', totalLots),
          })}
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="warning-box">
          <AlertTriangle size={16} />
          <div>
            {warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        </div>
      )}

      {allPricesMissing && (
        <div className="warning-box warning-box--soft">
          <AlertTriangle size={16} />
          <div>
            <p>{t('positions.noPrices')}</p>
          </div>
        </div>
      )}

      <div className="positions-list">
        <div className="position-columns" aria-hidden="true">
          <span>{t('positions.columnAsset')}</span>
          <span>{t('positions.columnAvgMarket')}</span>
          <span>{t('positions.columnPnl')}</span>
          <span>
            {t(isProfitMode ? 'positions.columnTargetProfit' : 'positions.columnTarget')}
          </span>
          <span />
        </div>

        {positions.map((position) => {
          const isOpen = expanded === position.symbol;
          const metadata = getAssetMetadata(position.baseAsset);
          const hasPrice = position.currentPrice !== null;
          const targetGain = formatPercent(targetPct, { signed: false });
          const closestLot = position.lots.reduce<LotView | null>((closest, lot) => {
            if (!closest) return lot;
            return (lot.requiredRisePct ?? Number.POSITIVE_INFINITY) <
              (closest.requiredRisePct ?? Number.POSITIVE_INFINITY)
              ? lot
              : closest;
          }, null);
          const insufficientGain =
            hasPrice && !position.isReady && closestLot?.requiredRisePct != null
              ? Math.max(0, closestLot.requiredRisePct)
              : null;
          const allBreakEven =
            position.lotCount > 0 && position.breakEvenLotCount === position.lotCount;
          const targetLine =
            position.breakEvenLotCount === 0
              ? t('positions.targetLine', { percent: targetGain })
              : allBreakEven
                ? t('positions.targetLineBreakEven')
                : t('positions.targetLineMixed', {
                    percent: targetGain,
                    fixed: position.breakEvenLotCount,
                  });
          const readyBreakEvenCount = position.lots.filter(
            (lot) => lot.isReady && lot.isBreakEven,
          ).length;
          const readyProfitCount = position.readyLotCount - readyBreakEvenCount;
          const readyCopyKey =
            isProfitMode && readyBreakEvenCount > 0 && readyProfitCount > 0
              ? 'positions.sellMixed'
              : readyBreakEvenCount > 0 || !isProfitMode
                ? 'positions.sellRecover'
                : 'positions.sellProfit';
          const sellColumnKey =
            isProfitMode && position.breakEvenLotCount > 0
              ? 'positions.colSellMixed'
              : isProfitMode
                ? 'positions.colSellProfit'
                : 'positions.colSellRecover';
          const nextCopyKey =
            closestLot?.isBreakEven
              ? 'positions.nextBreakEven'
              : isProfitMode
                ? 'positions.nextAtTargetProfit'
                : 'positions.nextAtTarget';
          const unfixedLosingLots = position.lots.filter(
            (lot) =>
              !lot.isBreakEven &&
              lot.currentPrice !== null &&
              lot.currentPrice < lot.remainingCost / lot.remainingQty,
          );

          return (
            <article
              className={`position-row${isOpen ? ' is-open' : ''}`}
              key={position.symbol}
            >
              <button
                type="button"
                className="position-summary"
                aria-expanded={isOpen}
                onClick={() => setExpanded(isOpen ? null : position.symbol)}
              >
                <span className="position-asset">
                  <AssetAvatar asset={position.baseAsset} />
                  <span className="position-asset-copy">
                    <span className="asset-title-row">
                      <strong>{position.baseAsset}</strong>
                      <span className="asset-quote">/{position.quoteAsset}</span>
                      {position.isReady && (
                        <span className="ready-dot-label">
                          <span className="ready-dot" />
                          {position.readyLotCount === position.lotCount
                            ? t('positions.allReady')
                            : t('positions.readyCount', {
                                ready: position.readyLotCount,
                              })}
                        </span>
                      )}
                    </span>
                    <span className="asset-subtitle">
                      {metadata.name} · {formatQuantity(position.quantity)} {position.baseAsset}
                    </span>
                  </span>
                </span>

                <span className="position-prices">
                  <span>
                    <small>{t('common.avg')}</small>
                    <strong>{formatPrice(position.avgEntry)}</strong>
                  </span>
                  <span className="price-arrow">→</span>
                  <span>
                    <small>
                      {t('common.now')}
                      {manualPrices[position.symbol] && (
                        <span className="manual-tag">{t('positions.manualTag')}</span>
                      )}
                    </small>
                    <strong>{formatPrice(position.currentPrice)}</strong>
                  </span>
                </span>

                <span className={`position-pnl ${position.pnl === null ? '' : position.pnl >= 0 ? 'is-positive' : 'is-negative'}`}>
                  <strong>{formatUsdtSigned(position.pnl)}</strong>
                  <small>{formatPercent(position.pnlPct)}</small>
                </span>

                <span className="position-target">
                  <span className="target-line">
                    <span>{targetLine}</span>
                    {position.readyLotCount > 0 ? (
                      <span className="ready-count">
                        {t('positions.readyFraction', {
                          ready: position.readyLotCount,
                          total: position.lotCount,
                        })}
                      </span>
                    ) : insufficientGain !== null ? (
                      <span className="needs-gain">
                        {t('positions.toGo', {
                          percent: formatPercent(insufficientGain, {
                            signed: false,
                          }),
                        })}
                      </span>
                    ) : (
                      <span className="needs-gain">{t('positions.noLivePrice')}</span>
                    )}
                  </span>
                  <span
                    className="progress-track"
                    role="progressbar"
                    aria-label={t('positions.progressAria', {
                      asset: position.baseAsset,
                    })}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(position.targetProgressPct)}
                  >
                    <span
                      className={`progress-fill${position.isReady ? ' is-ready' : ''}`}
                      style={{ width: `${Math.max(2, position.targetProgressPct)}%` }}
                    />
                  </span>
                  <span className="target-recover-line">
                    {position.readyLotCount > 0 ? (
                      t(readyCopyKey, {
                        quantity: formatQuantity(
                          position.readySellQty,
                          position.baseAsset,
                        ),
                        amount: formatUsdt(position.readyCashOut),
                        quote: position.quoteAsset,
                      })
                    ) : position.currentPrice && closestLot ? (
                      t(nextCopyKey, {
                        target: targetGain,
                        quantity: formatQuantity(
                          closestLot.sellQtyAtTarget,
                          position.baseAsset,
                        ),
                        amount: formatUsdt(closestLot.cashOutAtTarget),
                        quote: position.quoteAsset,
                      })
                    ) : (
                      t('positions.waitingPrice')
                    )}
                  </span>
                </span>

                <span className="position-chevron" aria-hidden="true">
                  <ChevronDown size={19} strokeWidth={2} />
                </span>
              </button>

              {isOpen && (
                <div className="position-detail">
                  <div className="detail-toolbar">
                    <div className="detail-title-block">
                      <div className="detail-title">
                        <ShieldCheck size={15} />
                        {t('positions.buyOrders')}
                      </div>
                      <p>{t('positions.lotsNote')}</p>
                      {unfixedLosingLots.length > 0 && (
                        <button
                          type="button"
                          className="link-button link-button--muted detail-fix-button"
                          onClick={() =>
                            unfixedLosingLots.forEach((lot) =>
                              onToggleBreakEvenLot(lot.id),
                            )
                          }
                        >
                          <Wrench size={13} />
                          {t('positions.fixLosing', {
                            count: unfixedLosingLots.length,
                          })}
                        </button>
                      )}
                    </div>
                    <ManualPriceControl
                      symbol={position.symbol}
                      asset={position.baseAsset}
                      manualPrice={manualPrices[position.symbol]}
                      marketStatus={marketStatus}
                      marketUpdatedAt={marketUpdatedAt}
                      onSetManualPrice={(price) => onSetManualPrice(position.symbol, price)}
                    />
                  </div>

                  <div
                    className="lots-table"
                    role="table"
                    aria-label={t('positions.tableAria', {
                      asset: position.baseAsset,
                    })}
                  >
                    <div className="lots-head" role="row">
                      <span role="columnheader">{t('positions.colBuyOrder')}</span>
                      <span role="columnheader">{t('positions.colEntry')}</span>
                      <span role="columnheader">{t('positions.colMarket')}</span>
                      <span role="columnheader">{t('positions.colPnl')}</span>
                      <span role="columnheader">{t('positions.colTarget')}</span>
                      <span role="columnheader">
                        {t(sellColumnKey)}
                      </span>
                    </div>
                    {position.lots.map((lot) => (
                      <LotRow
                        key={lot.id}
                        lot={lot}
                        baseAsset={position.baseAsset}
                        quoteAsset={position.quoteAsset}
                        exitMode={exitMode}
                        onToggleBreakEvenLot={onToggleBreakEvenLot}
                      />
                    ))}
                  </div>

                  <AverageDownCalculator
                    position={position}
                    availableUsdt={deployableUsdt}
                    onOpenPlan={onOpenPlan}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function LotRow({
  lot,
  baseAsset,
  quoteAsset,
  exitMode,
  onToggleBreakEvenLot,
}: {
  lot: LotView;
  baseAsset: string;
  quoteAsset: string;
  exitMode: ExitMode;
  onToggleBreakEvenLot: (lotId: string) => void;
}) {
  const {
    t,
    formatDate,
    formatDateTime,
    formatPercent,
    formatPrice,
    formatQuantity,
    formatUsdt,
    formatUsdtSigned,
  } = useI18n();
  const isPositive = (lot.gainPct ?? 0) >= 0;
  const isProfitMode = exitMode === 'profit';
  const recoversCost = lot.isBreakEven || !isProfitMode;
  const entryPrice = lot.remainingCost / lot.remainingQty;
  const isLosing = lot.currentPrice !== null && lot.currentPrice < entryPrice;
  const boughtQty = formatQuantity(lot.originalQty);

  return (
    <div
      className={`lot-row${lot.isReady ? ' is-ready' : ''}${lot.isBreakEven ? ' is-break-even' : ''}`}
      role="row"
    >
      <div className="lot-cell lot-order" role="cell">
        <span className="cell-label">{t('positions.colBuyOrder')}</span>
        <strong>{formatQuantity(lot.remainingQty, baseAsset)}</strong>
        <small title={formatDateTime(lot.openedAt)}>
          {formatDate(lot.openedAt)}
          {lot.partialSold && (
            <span className="partial-tag">{t('positions.partiallySold')}</span>
          )}
        </small>
        {lot.partialSold && (
          <span className="lot-bought-qty">
            {t('positions.ofBought', { quantity: boughtQty })}
          </span>
        )}
      </div>

      <div className="lot-cell" role="cell">
        <span className="cell-label">{t('positions.colEntry')}</span>
        <strong>{formatPrice(entryPrice)}</strong>
        <small>{quoteAsset}</small>
      </div>

      <div className="lot-cell" role="cell">
        <span className="cell-label">{t('positions.colMarket')}</span>
        <strong>{formatPrice(lot.currentPrice)}</strong>
        <small>{quoteAsset}</small>
      </div>

      <div
        className={`lot-cell lot-pnl ${isPositive ? 'is-positive' : 'is-negative'}`}
        role="cell"
      >
        <span className="cell-label">{t('positions.colPnl')}</span>
        <strong>
          {formatUsdtSigned(
            lot.currentPrice !== null
              ? lot.remainingQty * lot.currentPrice - lot.remainingCost
              : null,
          )}
        </strong>
        <small>{formatPercent(lot.gainPct)}</small>
      </div>

      <div className="lot-cell lot-target-cell" role="cell">
        <span className="cell-label">{t('positions.colTarget')}</span>
        <strong>{formatPrice(lot.targetPrice)}</strong>
        {lot.isReady ? (
          <span className="lot-status lot-status--ready">
            <Check size={11} strokeWidth={3} /> {t('positions.ready')}
          </span>
        ) : lot.requiredRisePct !== null ? (
          <span className="lot-status">
            {t('positions.needsRise', {
              percent: formatPercent(lot.requiredRisePct, { signed: false }),
            })}
          </span>
        ) : (
          <span className="lot-status">{t('positions.noLivePrice')}</span>
        )}
        {(lot.isBreakEven || isLosing) && (
          <button
            type="button"
            className={`lot-fix-toggle${lot.isBreakEven ? ' is-active' : ''}`}
            aria-pressed={lot.isBreakEven}
            aria-label={t(
              lot.isBreakEven ? 'positions.unfixLotAria' : 'positions.fixLotAria',
            )}
            onClick={() => onToggleBreakEvenLot(lot.id)}
          >
            <Wrench size={10} />
            {t(lot.isBreakEven ? 'positions.fixedLot' : 'positions.fixLot')}
          </button>
        )}
      </div>

      <div
        className={`lot-cell lot-recovery${lot.isReady ? ' is-ready' : ''}`}
        role="cell"
      >
        <span className="cell-label">
          {t(recoversCost ? 'positions.colSellRecover' : 'positions.colSellProfit')}
        </span>
        {lot.isReady ? (
          <>
            <strong>
              {t('positions.sellQty', {
                quantity: formatQuantity(lot.sellQtyAtCurrent, baseAsset),
              })}
            </strong>
            <small className="recovery-return">
              {t(recoversCost ? 'positions.recoverBack' : 'positions.profitBack', {
                amount: formatUsdt(lot.cashOutAtCurrent),
                quote: quoteAsset,
              })}
            </small>
            <span className="recovery-keeps">
              {t('positions.keeps', {
                quantity: formatQuantity(lot.remainingQtyAtCurrent, baseAsset),
              })}
            </span>
          </>
        ) : (
          <>
            <strong className="recovery-at-target">
              {t('positions.atTarget', {
                quantity: formatQuantity(lot.sellQtyAtTarget, baseAsset),
              })}
            </strong>
            <small>
              {t(recoversCost ? 'positions.recovers' : 'positions.locksIn', {
                amount: formatUsdt(lot.cashOutAtTarget),
                quote: quoteAsset,
              })}
            </small>
          </>
        )}
      </div>
    </div>
  );
}

interface ManualPriceControlProps {
  symbol: string;
  asset: string;
  manualPrice?: number;
  marketStatus: MarketStatus;
  marketUpdatedAt: number | null;
  onSetManualPrice: (price: number | null) => void;
}

function ManualPriceControl({
  symbol,
  asset,
  manualPrice,
  marketStatus,
  marketUpdatedAt,
  onSetManualPrice,
}: ManualPriceControlProps) {
  const { t, timeAgo, parseNumber } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(manualPrice ? String(manualPrice) : '');

  const sourceLabel = manualPrice
    ? t('positions.manualOverride')
    : marketStatus === 'stale'
      ? t('positions.cached', { time: timeAgo(marketUpdatedAt) })
      : marketStatus === 'error'
        ? t('positions.liveUnavailable')
        : marketStatus === 'loading'
          ? t('positions.updating')
          : t('positions.binanceLive', { time: timeAgo(marketUpdatedAt) });

  const submit = () => {
    const parsed = parseNumber(draft);
    if (parsed > 0) {
      onSetManualPrice(parsed);
      setEditing(false);
    }
  };

  if (editing) {
    return (
      <form
        className="manual-price-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label>
          <span>
            {t('positions.manualPriceFor', { asset })}
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            aria-label={t('positions.manualPriceAria', { symbol })}
          />
        </label>
        <button
          type="submit"
          className="icon-button icon-button--small"
          aria-label={t('positions.saveManualPrice')}
          disabled={parseNumber(draft) <= 0}
        >
          <Check size={15} />
        </button>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={() => setEditing(false)}
          aria-label={t('positions.cancelManualPrice')}
        >
          <X size={15} />
        </button>
      </form>
    );
  }

  return (
    <div className="manual-price-control">
      <span className="price-source">
        <span className={`source-dot source-dot--${manualPrice ? 'manual' : marketStatus}`} />
        {sourceLabel}
      </span>
      {manualPrice ? (
        <button
          type="button"
          className="link-button link-button--muted"
          onClick={() => onSetManualPrice(null)}
        >
          <RotateCcw size={13} /> {t('positions.useLive')}
        </button>
      ) : (
        <button
          type="button"
          className="link-button link-button--muted"
          onClick={() => {
            setDraft('');
            setEditing(true);
          }}
        >
          <PencilLine size={13} /> {t('positions.setPrice')}
        </button>
      )}
    </div>
  );
}
