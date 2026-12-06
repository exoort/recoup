import { useState } from 'react';
import { ArrowUpRight, Info, TrendingDown } from 'lucide-react';
import { calculateTargetAverageBuy, projectPosition } from '../domain/planner';
import type { PositionView } from '../domain/types';
import { useI18n } from '../i18n';
import { NumberField } from './NumberField';

interface AverageDownCalculatorProps {
  position: PositionView;
  availableUsdt: number;
  onOpenPlan: () => void;
}

const GAP_PRESETS = [25, 50, 75];

function roundPrice(value: number): number {
  const absolute = Math.abs(value);
  const decimals = absolute >= 1000 ? 2 : absolute >= 1 ? 4 : absolute >= 0.01 ? 6 : 8;
  return Number(value.toFixed(decimals));
}

export function AverageDownCalculator({
  position,
  availableUsdt,
  onOpenPlan,
}: AverageDownCalculatorProps) {
  const {
    t,
    language,
    formatPercent,
    formatPrice,
    formatQuantity,
    formatUsdt,
  } = useI18n();
  const { currentPrice, avgEntry } = position;
  const canPlan = currentPrice !== null && currentPrice > 0 && avgEntry > currentPrice;
  const initialTarget = roundPrice(
    currentPrice !== null ? currentPrice + (avgEntry - currentPrice) * 0.5 : avgEntry,
  );
  const [targetAverage, setTargetAverage] = useState(initialTarget);
  const [activeGap, setActiveGap] = useState<number | null>(50);

  if (!canPlan || currentPrice === null) {
    return (
      <section className="inline-dip inline-dip--unavailable">
        <div className="inline-dip-heading">
          <span className="inline-dip-icon">
            <TrendingDown size={17} />
          </span>
          <div>
            <h3>{t('average.title')}</h3>
            <p>
              {currentPrice === null
                ? t('average.unavailableNoPrice')
                : t('average.unavailableNotBelow')}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const result = calculateTargetAverageBuy(
    {
      avgEntry,
      currentPrice,
      quantity: position.quantity,
      targetAverage,
    },
    language,
  );
  const projected = result.valid
    ? projectPosition(
        {
          avgEntry,
          currentPrice,
          quantity: position.quantity,
          cost: position.cost,
        },
        result.cost,
      )
    : null;
  const shortfall = result.valid ? Math.max(0, result.cost - availableUsdt) : 0;

  const setGap = (gap: number) => {
    setActiveGap(gap);
    setTargetAverage(roundPrice(avgEntry - (avgEntry - currentPrice) * (gap / 100)));
  };

  return (
    <section className="inline-dip">
      <div className="inline-dip-heading">
        <span className="inline-dip-icon">
          <TrendingDown size={17} />
        </span>
        <div>
          <h3>{t('average.title')}</h3>
          <p>{t('average.description')}</p>
        </div>
      </div>

      <div className="inline-dip-controls">
        <label className="inline-target-field">
          <span>{t('average.targetAverage')}</span>
          <span className="input-with-suffix">
            <NumberField
              value={targetAverage}
              onChange={(value) => {
                setTargetAverage(value);
                setActiveGap(null);
              }}
              min={0}
              ariaLabel={t('average.targetAria', {
                asset: position.baseAsset,
              })}
              className="inline-target-input"
            />
            <span>{position.quoteAsset}</span>
          </span>
        </label>

        <div className="gap-presets" aria-label={t('average.quickTargets')}>
          {GAP_PRESETS.map((gap) => (
            <button
              key={gap}
              type="button"
              className={`gap-preset${activeGap === gap ? ' is-active' : ''}`}
              onClick={() => setGap(gap)}
              aria-pressed={activeGap === gap}
            >
              {t('average.closePercent', { percent: gap })}
            </button>
          ))}
        </div>
      </div>

      {result.valid && projected ? (
        <div className="inline-dip-result">
          <div className="inline-dip-action">
            <span>
              {t('average.buyAt', {
                price: formatPrice(currentPrice),
                quote: position.quoteAsset,
              })}
            </span>
            <strong>
              {formatQuantity(result.quantity, position.baseAsset)}
            </strong>
            <span>
              {t('average.forApprox', {
                amount: formatUsdt(result.cost),
                quote: position.quoteAsset,
              })}
            </span>
          </div>

          <div className="inline-dip-stats">
            <div>
              <span>{t('common.newAverage')}</span>
              <strong>{formatPrice(result.newAvgEntry)}</strong>
            </div>
            <div>
              <span>{t('average.averageReduction')}</span>
              <strong>{formatPercent(projected.avgReductionPct, { signed: false })}</strong>
            </div>
            <div>
              <span>{t('average.lossAfterBuy')}</span>
              <strong className={projected.newLossPct < 0 ? 'text-negative' : 'text-positive'}>
                {formatPercent(projected.newLossPct)}
              </strong>
            </div>
          </div>

          {shortfall > 0 && (
            <div className="inline-dip-budget-note">
              <Info size={14} />
              {availableUsdt > 0
                ? t('average.shortfall', {
                    amount: formatUsdt(shortfall),
                    quote: position.quoteAsset,
                  })
                : t('average.addFunds', {
                    amount: formatUsdt(result.cost),
                    quote: position.quoteAsset,
                  })}
              <button type="button" className="link-button" onClick={onOpenPlan}>
                {t('average.openPlan')} <ArrowUpRight size={13} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="inline-dip-warning">
          <Info size={14} />
          {result.reason}
        </div>
      )}

      <p className="inline-dip-disclaimer">{t('average.disclaimer')}</p>
    </section>
  );
}
