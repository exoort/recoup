import { useMemo } from 'react';
import {
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUpRight,
  Check,
  Columns3,
  FlaskConical,
  Info,
  Layers3,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import {
  allocateBudget,
  buildLadderLevels,
  calculateDeployable,
  getPositionCap,
  projectPosition,
  type LadderLevel,
} from '../domain/planner';
import type {
  AllocationMode,
  LadderTranche,
  PlannerPosition,
  PositionView,
} from '../domain/types';
import type { AppSettings } from '../lib/settings';
import type { MarketStatus } from '../hooks/useMarketPrices';
import { useI18n, type MessageKey } from '../i18n';
import { getAssetMetadata } from '../lib/assets';
import { AssetAvatar } from './AssetAvatar';
import { NumberField } from './NumberField';
import { PriceStatus } from './PriceStatus';

interface DipPlanViewProps {
  positions: PositionView[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  marketStatus: MarketStatus;
  marketUpdatedAt: number | null;
  marketError: string | null;
  onRefreshPrices: () => void;
  onOpenPortfolio: () => void;
  onOpenImport: () => void;
}

const MODES = [
  {
    id: 'balanced' as AllocationMode,
    labelKey: 'dip.mode.balanced.label' as MessageKey,
    icon: Scale,
    descriptionKey: 'dip.mode.balanced.description' as MessageKey,
  },
  {
    id: 'deepest' as AllocationMode,
    labelKey: 'dip.mode.deepest.label' as MessageKey,
    icon: ArrowDownWideNarrow,
    descriptionKey: 'dip.mode.deepest.description' as MessageKey,
  },
  {
    id: 'equal' as AllocationMode,
    labelKey: 'dip.mode.equal.label' as MessageKey,
    icon: Columns3,
    descriptionKey: 'dip.mode.equal.description' as MessageKey,
  },
  {
    id: 'manual' as AllocationMode,
    labelKey: 'dip.mode.manual.label' as MessageKey,
    icon: SlidersHorizontal,
    descriptionKey: 'dip.mode.manual.description' as MessageKey,
  },
] as const;

const SCENARIOS = [10, 20, 30] as const;

export function DipPlanView({
  positions,
  settings,
  onUpdateSettings,
  marketStatus,
  marketUpdatedAt,
  marketError,
  onRefreshPrices,
  onOpenPortfolio,
  onOpenImport,
}: DipPlanViewProps) {
  const {
    t,
    formatPercent,
    formatPrice,
    formatQuantity,
    formatUsdt,
    formatUsdtSigned,
  } = useI18n();
  const available = settings.availableUsdt;
  const reserve = settings.reserveUsdt;
  const deployable = calculateDeployable(available, reserve);
  const limits = {
    maxAssetSharePct: settings.maxAssetSharePct,
    maxAddPct: settings.maxAddPct,
  };

  const pricedPositions = useMemo(
    () => positions.filter((position) => position.currentPrice !== null),
    [positions],
  );
  const losingPositions = useMemo(
    () =>
      pricedPositions.filter(
        (position) =>
          position.currentPrice !== null && position.currentPrice < position.avgEntry,
      ),
    [pricedPositions],
  );
  const plannerPositions = useMemo<PlannerPosition[]>(
    () =>
      pricedPositions.map((position) => ({
        symbol: position.symbol,
        avgEntry: position.avgEntry,
        currentPrice: position.currentPrice as number,
        quantity: position.quantity,
        cost: position.cost,
      })),
    [pricedPositions],
  );

  const allocations = useMemo(
    () =>
      allocateBudget({
        positions: plannerPositions,
        budget: deployable,
        limits,
        mode: settings.allocationMode,
        excludedSymbols: settings.excludedSymbols,
        manualAllocations: settings.manualAllocations,
      }),
    [
      plannerPositions,
      deployable,
      settings.maxAssetSharePct,
      settings.maxAddPct,
      settings.allocationMode,
      settings.excludedSymbols,
      settings.manualAllocations,
    ],
  );

  const totalAllocated = Object.values(allocations).reduce((sum, amount) => sum + amount, 0);
  const remaining = Math.max(0, deployable - totalAllocated);
  const manualRequestedTotal = losingPositions
    .filter((position) => !settings.excludedSymbols.includes(position.symbol))
    .reduce(
      (sum, position) => sum + (settings.manualAllocations[position.symbol] ?? 0),
      0,
    );
  const includedCount = losingPositions.filter(
    (position) => !settings.excludedSymbols.includes(position.symbol),
  ).length;
  const profitableCount = pricedPositions.length - losingPositions.length;
  const awaitingPriceCount = positions.length - pricedPositions.length;
  const activeMode = MODES.find((mode) => mode.id === settings.allocationMode) ?? MODES[0];

  const portfolioPnl = pricedPositions.reduce(
    (sum, position) => sum + (position.pnl ?? 0),
    0,
  );
  const portfolioCost = pricedPositions.reduce((sum, position) => sum + position.cost, 0);
  const currentPnlPct = portfolioCost > 0 ? (portfolioPnl / portfolioCost) * 100 : 0;
  const afterCost = portfolioCost + totalAllocated;
  const afterPnlPct = afterCost > 0 ? (portfolioPnl / afterCost) * 100 : 0;

  const tranches = settings.ladderTranches;
  const ladderLevels = useMemo(
    () => buildLadderLevels(allocations, plannerPositions, tranches),
    [allocations, plannerPositions, tranches],
  );
  const stressRows = useMemo(
    () =>
      buildStressRows(
        pricedPositions,
        allocations,
        settings.ladderEnabled ? ladderLevels : [],
      ),
    [pricedPositions, allocations, settings.ladderEnabled, ladderLevels],
  );

  const changeMode = (mode: AllocationMode) => {
    if (mode === settings.allocationMode) return;
    if (mode === 'manual') {
      const seeded: Record<string, number> = { ...settings.manualAllocations };
      Object.entries(allocations).forEach(([symbol, amount]) => {
        seeded[symbol] = Math.round(amount * 100) / 100;
      });
      onUpdateSettings({ allocationMode: mode, manualAllocations: seeded });
    } else {
      onUpdateSettings({ allocationMode: mode });
    }
  };

  const toggleIncluded = (symbol: string) => {
    const excluded = settings.excludedSymbols.includes(symbol)
      ? settings.excludedSymbols.filter((item) => item !== symbol)
      : [...settings.excludedSymbols, symbol];
    onUpdateSettings({ excludedSymbols: excluded });
  };

  const allIncluded =
    losingPositions.length > 0 &&
    losingPositions.every((position) => !settings.excludedSymbols.includes(position.symbol));

  const resetInclusions = () => {
    if (allIncluded) {
      const losingSymbols = new Set(losingPositions.map((position) => position.symbol));
      onUpdateSettings({
        excludedSymbols: Array.from(
          new Set([...settings.excludedSymbols, ...losingSymbols]),
        ),
      });
    } else {
      const losingSymbols = new Set(losingPositions.map((position) => position.symbol));
      onUpdateSettings({
        excludedSymbols: settings.excludedSymbols.filter(
          (symbol) => !losingSymbols.has(symbol),
        ),
      });
    }
  };

  const setTranche = (index: number, patch: Partial<LadderTranche>) => {
    onUpdateSettings({
      ladderTranches: tranches.map((tranche, trancheIndex) =>
        trancheIndex === index ? { ...tranche, ...patch } : tranche,
      ),
    });
  };

  return (
    <div className="plan-view">
      <section className="plan-intro page-intro">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            {t('header.dipPlan')} <span className="eyebrow-slash">/</span>{' '}
            {t('common.onlyUsdt')}
          </div>
          <h1>
            {t('dip.hero.line1')}
            <br /> <em>{t('dip.hero.em')}</em>
          </h1>
          <p>{t('dip.intro')}</p>
        </div>
        <div className="intro-side intro-side--right">
          <PriceStatus
            status={marketStatus}
            updatedAt={marketUpdatedAt}
            error={marketError}
            onRefresh={onRefreshPrices}
          />
          <span className="projection-chip">
            <Target size={13} /> {t('dip.projectionChip')}
          </span>
        </div>
      </section>

      <section className="plan-controls" aria-label={t('dip.controlsAria')}>
        <div className="budget-card">
          <div className="budget-card-top">
            <div className="card-kicker card-kicker--inverse">
              <Wallet size={15} />
              {t('common.availableUsdt')}
            </div>
            <span className="budget-currency">{t('common.stablecoinsShort')}</span>
          </div>
          <div className="budget-input-row">
            <NumberField
              value={available}
              onChange={(value) =>
                onUpdateSettings({
                  availableUsdt: value,
                  reserveUsdt: Math.min(reserve, value),
                })
              }
              ariaLabel={t('common.availableUsdt')}
              className="budget-input"
              max={1_000_000_000_000}
            />
          </div>
          <div className="budget-fields">
            <label>
              <span>{t('dip.safetyReserve')}</span>
              <span className="input-with-suffix input-with-suffix--dark">
                <NumberField
                  value={reserve}
                  onChange={(value) => onUpdateSettings({ reserveUsdt: value })}
                  ariaLabel={t('dip.safetyReserveAria')}
                  className="compact-number-input"
                  max={available}
                />
                <small>{t('common.stablecoinsShort')}</small>
              </span>
            </label>
            <div className="deployable-readout">
              <span>{t('common.deployable')}</span>
              <strong>{formatUsdt(deployable)}</strong>
            </div>
          </div>
          <p className="budget-hint">
            <Info size={13} />
            {t('dip.budgetHint')}
          </p>
        </div>

        <div className="strategy-card">
          <div className="strategy-heading">
            <div>
              <div className="card-kicker">
                <Sparkles size={15} />
                {t('dip.allocationStyle')}
              </div>
              <h2>{t('dip.splitTitle')}</h2>
            </div>
            <span className="strategy-count">
              {t('dip.included', { count: includedCount })}
            </span>
          </div>

          <div className="mode-grid" role="group" aria-label={t('dip.strategyAria')}>
            {MODES.map((mode) => {
              const Icon = mode.icon;
              const active = settings.allocationMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  className={`mode-button${active ? ' is-active' : ''}`}
                  onClick={() => changeMode(mode.id)}
                  aria-pressed={active}
                >
                  <span className="mode-icon">
                    <Icon size={16} />
                  </span>
                  <span>{t(mode.labelKey)}</span>
                  {active && <Check size={13} className="mode-check" />}
                </button>
              );
            })}
          </div>

          <p className="strategy-description">{t(activeMode.descriptionKey)}</p>

          <div className="risk-controls">
            <label>
              <span>{t('dip.maxPerAsset')}</span>
              <span className="input-with-suffix">
                <NumberField
                  value={settings.maxAssetSharePct}
                  onChange={(value) => onUpdateSettings({ maxAssetSharePct: value })}
                  ariaLabel={t('dip.maxPerAssetAria')}
                  className="compact-number-input"
                  min={1}
                  max={100}
                />
                <small>%</small>
              </span>
            </label>
            <label>
              <span>{t('dip.maxAdded')}</span>
              <span className="input-with-suffix">
                <NumberField
                  value={settings.maxAddPct}
                  onChange={(value) => onUpdateSettings({ maxAddPct: value })}
                  ariaLabel={t('dip.maxAddedAria')}
                  className="compact-number-input"
                  min={1}
                  max={500}
                />
                <small>%</small>
              </span>
            </label>
          </div>
        </div>

        <div className="plan-summary-card">
          <div className="plan-summary-top">
            <span className="plan-summary-kicker">{t('dip.readyToDeploy')}</span>
            <span className="plan-summary-badge">{t('common.stablecoinsShort')}</span>
          </div>
          <div className="plan-summary-amount">{formatUsdt(totalAllocated)}</div>
          <div className="plan-summary-sub">
            {includedCount > 0
              ? t('dip.acrossPositions', { count: includedCount })
              : t('dip.noLosingSelected')}
          </div>

          <div className="plan-budget-meter">
            <span
              style={{
                width: `${deployable > 0 ? Math.min(100, (totalAllocated / deployable) * 100) : 0}%`,
              }}
            />
          </div>
          <div className="plan-summary-meter-labels">
            <span>{t('dip.planned', { amount: formatUsdt(totalAllocated) })}</span>
            <span>{t('dip.left', { amount: formatUsdt(remaining) })}</span>
          </div>

          <div className="plan-summary-foot">
            <div>
              <span>{t('common.currentPnl')}</span>
              <strong>{formatPercent(currentPnlPct)}</strong>
            </div>
            <span className="plan-summary-arrow">
              <ArrowRight size={15} />
            </span>
            <div>
              <span>{t('common.afterFunding')}</span>
              <strong>{formatPercent(afterPnlPct)}</strong>
            </div>
          </div>
          <p className="plan-summary-note">{t('dip.summaryNote')}</p>
        </div>
      </section>

      {positions.length === 0 ? (
        <section className="plan-empty">
          <span className="plan-empty-icon">
            <Wallet size={24} />
          </span>
          <h2>{t('dip.emptyTitle')}</h2>
          <p>{t('dip.emptyBody')}</p>
          <button type="button" className="button button--ink" onClick={onOpenImport}>
            {t('common.importCsv')}
            <ArrowRight size={15} />
          </button>
        </section>
      ) : (
        <>
          <section className="allocation-panel">
            <div className="section-heading allocation-heading">
              <div>
                <div className="section-kicker">{t('dip.planKicker')}</div>
                <h2>{t('dip.allocationTitle')}</h2>
              </div>
              <div className="allocation-actions">
                {profitableCount > 0 && (
                  <span className="muted-meta">
                    {t('dip.profitableExcluded', { count: profitableCount })}
                  </span>
                )}
                {losingPositions.length > 0 && (
                  <button type="button" className="link-button" onClick={resetInclusions}>
                    {allIncluded ? t('dip.excludeAll') : t('dip.includeAll')}
                  </button>
                )}
              </div>
            </div>

            {awaitingPriceCount > 0 && (
              <div className="warning-box warning-box--soft">
                <Info size={15} />
                <div>
                  <p>{t('dip.awaitingPrice', { count: awaitingPriceCount })}</p>
                </div>
              </div>
            )}

            {losingPositions.length === 0 ? (
              <div className="allocation-empty">
                <span className="allocation-empty-icon">
                  <ShieldAlert size={22} />
                </span>
                {pricedPositions.length === 0 ? (
                  <>
                    <h3>{t('dip.needPricesTitle')}</h3>
                    <p>{t('dip.needPricesBody')}</p>
                    <div className="allocation-empty-actions">
                      <button
                        type="button"
                        className="button button--soft"
                        onClick={onRefreshPrices}
                      >
                        {t('common.refreshPrices')}
                      </button>
                      <button
                        type="button"
                        className="button button--soft"
                        onClick={onOpenPortfolio}
                      >
                        {t('common.openPortfolio')}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>{t('dip.noLosingTitle')}</h3>
                    <p>{t('dip.noLosingBody')}</p>
                    <button
                      type="button"
                      className="button button--soft"
                      onClick={onOpenPortfolio}
                    >
                      {t('dip.backToPortfolio')}
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="allocation-table">
                <div className="allocation-head" aria-hidden="true">
                  <span />
                  <span>{t('dip.colPosition')}</span>
                  <span>{t('dip.colMarketVsAvg')}</span>
                  <span>{t('dip.colAllocation')}</span>
                  <span>{t('dip.colYouBuy')}</span>
                  <span>{t('dip.colAfterBuy')}</span>
                </div>

                {losingPositions.map((position) => {
                  const included = !settings.excludedSymbols.includes(position.symbol);
                  const allocation = allocations[position.symbol] ?? 0;
                  const cap = getPositionCap(position.cost, deployable, limits);
                  const projected = projectPosition(
                    {
                      avgEntry: position.avgEntry,
                      currentPrice: position.currentPrice as number,
                      quantity: position.quantity,
                      cost: position.cost,
                    },
                    allocation,
                  );
                  const metadata = getAssetMetadata(position.baseAsset);
                  const manualValue =
                    settings.manualAllocations[position.symbol] ?? allocation;

                  return (
                    <div
                      className={`allocation-row${included ? '' : ' is-excluded'}${allocation > 0 ? ' is-funded' : ''}`}
                      key={position.symbol}
                    >
                      <button
                        type="button"
                        className={`include-toggle${included ? ' is-checked' : ''}`}
                        role="checkbox"
                        aria-checked={included}
                        aria-label={t(
                          included ? 'dip.excludeAria' : 'dip.includeAria',
                          { asset: position.baseAsset },
                        )}
                        onClick={() => toggleIncluded(position.symbol)}
                      >
                        {included && <Check size={13} strokeWidth={3} />}
                      </button>

                      <div className="allocation-asset">
                        <AssetAvatar asset={position.baseAsset} />
                        <div>
                          <strong>
                            {position.baseAsset}
                            <span>/{position.quoteAsset}</span>
                          </strong>
                          <span>
                            {metadata.name} · {formatQuantity(position.quantity, position.baseAsset)}
                          </span>
                        </div>
                        <span className={`loss-chip${included ? '' : ' is-muted'}`}>
                          <ArrowDown size={11} />
                          {formatPercent(position.pnlPct, { signed: false })}
                        </span>
                      </div>

                      <div className="allocation-market">
                        <div>
                          <span>{t('common.avg')}</span>
                          <strong>{formatPrice(position.avgEntry)}</strong>
                        </div>
                        <div>
                          <span>{t('common.now')}</span>
                          <strong>{formatPrice(position.currentPrice)}</strong>
                        </div>
                      </div>

                      <div className="allocation-amount">
                        {settings.allocationMode === 'manual' ? (
                          <span className="input-with-suffix allocation-input-wrap">
                            <NumberField
                              value={manualValue}
                              onChange={(value) =>
                                onUpdateSettings({
                                  manualAllocations: {
                                    ...settings.manualAllocations,
                                    [position.symbol]: value,
                                  },
                                })
                              }
                              ariaLabel={t('dip.manualAllocationAria', {
                                asset: position.baseAsset,
                                quote: position.quoteAsset,
                              })}
                              className="allocation-input"
                              max={cap}
                              disabled={!included}
                            />
                            <small>{position.quoteAsset}</small>
                          </span>
                        ) : (
                          <strong className="allocation-value">
                            {formatUsdt(allocation)}{' '}
                            <small>{position.quoteAsset}</small>
                          </strong>
                        )}
                        <span className="cap-label">
                          {t('dip.cap', { amount: formatUsdt(cap) })}
                        </span>
                      </div>

                      <div className="allocation-buy">
                        <strong>
                          {allocation > 0
                            ? `+${formatQuantity(projected.boughtQty, position.baseAsset)}`
                            : '—'}
                        </strong>
                        <span>
                          {t('dip.buyAt', {
                            price: formatPrice(position.currentPrice),
                            quote: position.quoteAsset,
                          })}
                        </span>
                      </div>

                      <div className="allocation-after">
                        <div>
                          <span>{t('common.newAverage')}</span>
                          <strong>
                            {allocation > 0
                              ? formatPrice(projected.newAvgEntry)
                              : formatPrice(position.avgEntry)}
                          </strong>
                        </div>
                        <div>
                          <span>{t('common.lossAfter')}</span>
                          <strong className="text-negative">
                            {formatPercent(
                              allocation > 0 ? projected.newLossPct : position.pnlPct,
                            )}
                          </strong>
                        </div>
                        {allocation > 0 && projected.avgReductionPct > 0 && (
                          <span className="avg-improvement">
                            <ArrowDown size={11} />
                            {t('dip.lowerAverage', {
                              percent: formatPercent(projected.avgReductionPct, {
                                signed: false,
                              }),
                            })}
                          </span>
                        )}
                        {allocation > 0 && (
                          <span className="break-even-sell">
                            <Target size={11} />
                            <span>
                              {t('dip.fixSellLabel')}{' '}
                              <strong>
                                {t('dip.fixSellOrder', {
                                  quantity: formatQuantity(
                                    projected.newQuantity,
                                    position.baseAsset,
                                  ),
                                  price: formatPrice(projected.newAvgEntry),
                                  quote: position.quoteAsset,
                                })}
                              </strong>
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {settings.allocationMode === 'manual' &&
              manualRequestedTotal > deployable + 0.01 && (
                <p className="manual-budget-warning">
                  <Info size={13} />
                  {t('dip.manualWarning', {
                    total: formatUsdt(manualRequestedTotal),
                    deployable: formatUsdt(deployable),
                  })}
                </p>
              )}
          </section>

          <div className="plan-lower-grid">
            <section className="plan-card ladder-card">
              <div className="plan-card-heading">
                <div>
                  <div className="section-kicker">
                    <Layers3 size={13} /> {t('dip.ladderKicker')}
                  </div>
                  <h2>{t('dip.ladderTitle')}</h2>
                  <p>{t('dip.ladderBody')}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.ladderEnabled}
                  aria-label={t('dip.enableStaging')}
                  className={`switch${settings.ladderEnabled ? ' is-on' : ''}`}
                  onClick={() => onUpdateSettings({ ladderEnabled: !settings.ladderEnabled })}
                >
                  <span />
                </button>
              </div>

              <div className="ladder-config">
                {tranches.slice(0, 3).map((tranche, index) => (
                  <div className="tranche-config" key={`${tranche.dropPct}-${index}`}>
                    <span className="tranche-label">
                      {index === 0
                        ? t('common.now')
                        : t('dip.dipLabel', { index })}
                    </span>
                    <label>
                      <span>{t('dip.share')}</span>
                      <span className="input-with-suffix">
                        <NumberField
                          value={tranche.sharePct}
                          onChange={(value) => setTranche(index, { sharePct: value })}
                          ariaLabel={t('dip.shareAria', { index: index + 1 })}
                          className="compact-number-input"
                          max={100}
                        />
                        <small>%</small>
                      </span>
                    </label>
                    <label>
                      <span>{t('dip.trigger')}</span>
                      <span className="input-with-suffix">
                        <NumberField
                          value={tranche.dropPct}
                          onChange={(value) => setTranche(index, { dropPct: value })}
                          ariaLabel={t('dip.triggerAria', { index: index + 1 })}
                          className="compact-number-input"
                          max={95}
                          disabled={index === 0}
                        />
                        <small>{t('dip.dropSuffix')}</small>
                      </span>
                    </label>
                  </div>
                ))}
              </div>

              {settings.ladderEnabled ? (
                <>
                  {Math.abs(tranches.slice(0, 3).reduce((sum, t) => sum + t.sharePct, 0) - 100) > 0.01 && (
                    <p className="ladder-normalize-note">
                      <Info size={13} /> {t('dip.normalized')}
                    </p>
                  )}
                  {ladderLevels.length > 0 && totalAllocated > 0 ? (
                    <div className="ladder-table-wrap">
                      <div
                        className="ladder-table"
                        style={{
                          gridTemplateColumns: `minmax(90px, 0.8fr) repeat(${ladderLevels.length}, minmax(130px, 1fr))`,
                        }}
                      >
                        <div className="ladder-head-cell">{t('dip.asset')}</div>
                        {ladderLevels.map((level, index) => (
                          <div className="ladder-head-cell" key={`${level.dropPct}-${index}`}>
                            <strong>
                              {level.dropPct === 0
                                ? t('common.now')
                                : `−${formatPercent(level.dropPct, { signed: false })}`}
                            </strong>
                            <span>
                              {formatUsdt(level.totalSpend)} {t('common.stablecoinsShort')}
                            </span>
                          </div>
                        ))}

                        {losingPositions
                          .filter((position) => (allocations[position.symbol] ?? 0) > 0)
                          .map((position) => (
                            <LadderRow
                              key={position.symbol}
                              position={position}
                              levels={ladderLevels}
                            />
                          ))}
                      </div>
                    </div>
                  ) : (
                    <div className="ladder-empty">{t('dip.ladderEmpty')}</div>
                  )}
                  <p className="plan-disclaimer">{t('dip.disclaimer')}</p>
                </>
              ) : (
                <div className="ladder-off">
                  <div className="ladder-off-steps" aria-hidden="true">
                    <span>{t('dip.ladderOffStep1')}</span>
                    <span>{t('dip.ladderOffStep2')}</span>
                    <span>{t('dip.ladderOffStep3')}</span>
                  </div>
                  <p>{t('dip.ladderOffNote')}</p>
                </div>
              )}
            </section>

            <section className="plan-card stress-card">
              <div className="plan-card-heading">
                <div>
                  <div className="section-kicker">
                    <FlaskConical size={13} /> {t('dip.stressKicker')}
                  </div>
                  <h2>{t('dip.stressTitle')}</h2>
                  <p>{t('dip.stressBody')}</p>
                </div>
              </div>

              {totalAllocated <= 0 ? (
                <div className="stress-empty">{t('dip.stressEmpty')}</div>
              ) : (
                <div className="stress-table">
                  <div className="stress-head">
                    <span>{t('dip.strategy')}</span>
                    {SCENARIOS.map((scenario) => (
                      <span key={scenario}>−{scenario}%</span>
                    ))}
                  </div>
                  {stressRows.map((row) => (
                    <div
                      className={`stress-row${row.key === 'staged' ? ' is-staged' : ''}`}
                      key={row.key}
                    >
                      <span className="stress-label">{t(row.labelKey)}</span>
                      {row.cells.map((cell, index) => (
                        <span
                          className={`stress-cell ${cell.pnl >= 0 ? 'text-positive' : 'text-negative'}`}
                          key={SCENARIOS[index]}
                        >
                          <strong>{formatUsdtSigned(cell.pnl)}</strong>
                          <small>{formatPercent(cell.pnlPct)}</small>
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              <p className="plan-disclaimer">{t('dip.stressDisclaimer')}</p>
            </section>
          </div>

          <div className="risk-banner">
            <span className="risk-banner-icon">
              <ShieldAlert size={18} />
            </span>
            <div>
              <strong>{t('dip.riskTitle')}</strong>
              <p>{t('dip.riskBody')}</p>
            </div>
            <button type="button" className="button button--soft button--small" onClick={onOpenPortfolio}>
              {t('dip.reviewPositions')} <ArrowUpRight size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function LadderRow({
  position,
  levels,
}: {
  position: PositionView;
  levels: LadderLevel[];
}) {
  const { t, formatPrice, formatQuantity, formatUsdt } = useI18n();

  return (
    <>
      <div className="ladder-asset-cell">
        <AssetAvatar asset={position.baseAsset} size="sm" />
        <span>{position.baseAsset}</span>
      </div>
      {levels.map((level, index) => {
        const assetLevel = level.assets.find((asset) => asset.symbol === position.symbol);
        return (
          <div className="ladder-cell" key={`${level.dropPct}-${index}`}>
            {assetLevel ? (
              <>
                <strong>{formatQuantity(assetLevel.quantity, position.baseAsset)}</strong>
                <span>
                  {formatUsdt(assetLevel.spend)} {t('common.stablecoinsShort')}
                </span>
                <small>@ {formatPrice(assetLevel.triggerPrice)}</small>
              </>
            ) : (
              <span className="ladder-cell-empty">—</span>
            )}
          </div>
        );
      })}
    </>
  );
}

interface StressCell {
  pnl: number;
  pnlPct: number;
}

interface StressRow {
  key: string;
  labelKey: MessageKey;
  cells: StressCell[];
}

function buildStressRows(
  positions: PositionView[],
  allocations: Record<string, number>,
  ladderLevels: LadderLevel[],
): StressRow[] {
  const pricedPositions = positions.filter(
    (position): position is PositionView & { currentPrice: number } =>
      position.currentPrice !== null,
  );

  const calculate = (
    dropPct: number,
    strategy: 'nothing' | 'now' | 'staged',
  ): StressCell => {
    let value = 0;
    let cost = 0;

    pricedPositions.forEach((position) => {
      let quantity = position.quantity;
      let positionCost = position.cost;

      if (strategy === 'now') {
        const spend = allocations[position.symbol] ?? 0;
        quantity += spend / position.currentPrice;
        positionCost += spend;
      } else if (strategy === 'staged') {
        ladderLevels.forEach((level) => {
          if (dropPct + 0.0001 < level.dropPct) return;
          const assetLevel = level.assets.find((asset) => asset.symbol === position.symbol);
          if (!assetLevel) return;
          quantity += assetLevel.quantity;
          positionCost += assetLevel.spend;
        });
      }

      const scenarioPrice = position.currentPrice * (1 - dropPct / 100);
      value += quantity * scenarioPrice;
      cost += positionCost;
    });

    const pnl = value - cost;
    return {
      pnl,
      pnlPct: cost > 0 ? (pnl / cost) * 100 : 0,
    };
  };

  const rows: StressRow[] = [
    {
      key: 'nothing',
      labelKey: 'dip.doNothing',
      cells: SCENARIOS.map((scenario) => calculate(scenario, 'nothing')),
    },
    {
      key: 'now',
      labelKey: 'dip.deployNow',
      cells: SCENARIOS.map((scenario) => calculate(scenario, 'now')),
    },
  ];

  if (ladderLevels.length > 0) {
    rows.push({
      key: 'staged',
      labelKey: 'dip.stagedPlan',
      cells: SCENARIOS.map((scenario) => calculate(scenario, 'staged')),
    });
  }

  return rows;
}
