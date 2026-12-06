import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronRight, Info, TrendingDown } from 'lucide-react';
import { calculateBreakEvenOrders } from '../domain/planner';
import type { PositionView } from '../domain/types';
import { useI18n } from '../i18n';
import { BreakEvenSellDialog } from './BreakEvenSellDialog';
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
    formatUsdtSigned,
  } = useI18n();
  const { currentPrice, avgEntry } = position;
  const canPlan = currentPrice !== null && currentPrice > 0 && avgEntry > currentPrice;
  const initialSellPrice = roundPrice(
    currentPrice !== null ? currentPrice + (avgEntry - currentPrice) * 0.5 : avgEntry,
  );
  const [sellPrice, setSellPrice] = useState(initialSellPrice);
  const [activeGap, setActiveGap] = useState<number | null>(50);
  const [edited, setEdited] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const result =
    currentPrice !== null
      ? calculateBreakEvenOrders(
          {
            currentPrice,
            quantity: position.quantity,
            cost: position.cost,
            sellPrice,
          },
          language,
        )
      : null;

  useEffect(() => {
    if (!edited) setSellPrice(initialSellPrice);
  }, [edited, initialSellPrice]);

  useEffect(() => {
    if (!result?.valid) setDetailsOpen(false);
  }, [result?.valid]);

  if (!canPlan || currentPrice === null || !result) {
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

  const shortfall = result.valid ? Math.max(0, result.buyCost - availableUsdt) : 0;
  const pnlAtSell =
    result.valid && Math.abs(result.pnlAtSell) < 0.005 ? 0 : result.pnlAtSell;

  const setGap = (gap: number) => {
    setEdited(true);
    setActiveGap(gap);
    setDetailsOpen(false);
    setSellPrice(roundPrice(avgEntry - (avgEntry - currentPrice) * (gap / 100)));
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
          <span>{t('average.sellPrice')}</span>
          <span className="input-with-suffix">
            <NumberField
              value={sellPrice}
              onChange={(value) => {
                setEdited(true);
                setDetailsOpen(false);
                setSellPrice(value);
                setActiveGap(null);
              }}
              min={0}
              ariaLabel={t('average.sellPriceAria', {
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

      {result.valid ? (
        <div className="inline-dip-result">
          <div className="fix-orders">
            <div className={`fix-order is-buy${result.buyRequired ? '' : ' is-skipped'}`}>
              <span className="fix-order-step">1</span>
              <div className="fix-order-body">
                <span className="fix-order-label">{t('average.buyNow')}</span>
                {result.buyRequired ? (
                  <>
                    <strong>
                      {formatQuantity(result.buyQuantity, position.baseAsset)}
                    </strong>
                    <span>
                      {t('average.buyOrderDetail', {
                        price: formatPrice(currentPrice),
                        amount: formatUsdt(result.buyCost),
                        quote: position.quoteAsset,
                      })}
                    </span>
                  </>
                ) : (
                  <>
                    <strong>{t('average.noBuyNeeded')}</strong>
                    <span>{t('average.noBuyNeededBody')}</span>
                  </>
                )}
              </div>
            </div>

            <span className="fix-order-arrow" aria-hidden="true">
              <ArrowRight size={16} />
            </span>

            <button
              type="button"
              className="fix-order is-sell fix-order--clickable"
              onClick={() => setDetailsOpen(true)}
              aria-haspopup="dialog"
              aria-label={t('average.sellLaterAria')}
            >
              <span className="fix-order-step">2</span>
              <span className="fix-order-body">
                <span className="fix-order-label">{t('average.sellLater')}</span>
                <strong>
                  {formatQuantity(result.sellQuantity, position.baseAsset)}
                </strong>
                <span>
                  {t('average.sellOrderDetail', {
                    price: formatPrice(result.sellPrice),
                    amount: formatUsdt(result.sellProceeds),
                    quote: position.quoteAsset,
                  })}
                </span>
              </span>
              <ChevronRight
                className="fix-order-chevron"
                size={16}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="inline-dip-stats">
            <div>
              <span>{t('average.breakEvenPrice')}</span>
              <strong>{formatPrice(result.newAvgEntry)}</strong>
            </div>
            <div>
              <span>{t('average.riseToSell')}</span>
              <strong>{formatPercent(result.requiredRisePct, { signed: false })}</strong>
            </div>
            <div>
              <span>{t('average.pnlAtSell')}</span>
              <strong className={pnlAtSell > 0.005 ? 'text-positive' : undefined}>
                {formatUsdtSigned(pnlAtSell)}
              </strong>
            </div>
          </div>

          <p className="fix-plan-note">{t('average.fixNote')}</p>

          {shortfall > 0 && (
            <div className="inline-dip-budget-note">
              <Info size={14} />
              {availableUsdt > 0
                ? t('average.shortfall', {
                    amount: formatUsdt(shortfall),
                    quote: position.quoteAsset,
                  })
                : t('average.addFunds', {
                    amount: formatUsdt(result.buyCost),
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

      {detailsOpen && result.valid && (
        <BreakEvenSellDialog
          position={position}
          plan={result}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </section>
  );
}
