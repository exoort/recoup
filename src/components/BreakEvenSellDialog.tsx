import { useEffect, useRef } from 'react';
import { Layers3, X } from 'lucide-react';
import {
  buildBreakEvenSellDeals,
  type BreakEvenOrdersResult,
} from '../domain/planner';
import type { PositionView } from '../domain/types';
import { useI18n } from '../i18n';
import { AssetAvatar } from './AssetAvatar';

interface BreakEvenSellDialogProps {
  position: PositionView;
  plan: BreakEvenOrdersResult;
  onClose: () => void;
}

function pnlClass(value: number): string {
  if (value > 0.005) return 'is-positive';
  if (value < -0.005) return 'is-negative';
  return 'is-even';
}

export function BreakEvenSellDialog({
  position,
  plan,
  onClose,
}: BreakEvenSellDialogProps) {
  const {
    t,
    counted,
    formatDate,
    formatDateTime,
    formatPercent,
    formatPrice,
    formatQuantity,
    formatUsdt,
    formatUsdtSigned,
  } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog?.open) dialog.close();
    };
  }, []);

  const deals = buildBreakEvenSellDeals(
    position.lots,
    plan.sellPrice,
    plan.buyRequired ? plan.buyQuantity : 0,
    plan.buyRequired ? plan.buyCost : 0,
  );
  const totalCost = deals.reduce((sum, deal) => sum + deal.cost, 0);
  const totalProceeds = deals.reduce((sum, deal) => sum + deal.proceeds, 0);
  const totalPnl = totalProceeds - totalCost;
  const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;
  const existingOrderCount = position.lots.length;
  const subtitleKey = plan.buyRequired
    ? 'average.dialogSubtitle'
    : 'average.dialogSubtitleNoBuy';

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog fix-sell-dialog"
      aria-labelledby="fix-sell-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dialog-surface fix-sell-surface"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dialog-header">
          <div>
            <span className="dialog-icon dialog-icon--sell">
              <Layers3 size={19} />
            </span>
            <div>
              <h2 id="fix-sell-title">{t('average.dialogTitle')}</h2>
              <p>
                {t(subtitleKey, {
                  orders: counted('common.order', existingOrderCount),
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label={t('average.dialogCloseAria')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="dialog-body fix-sell-body">
          <div className="fix-sell-summary">
            <div>
              <span>{t('average.dialogSellOrder')}</span>
              <strong>
                {formatQuantity(plan.sellQuantity, position.baseAsset)}
              </strong>
              <small>
                {t('average.dialogAtPrice', {
                  price: formatPrice(plan.sellPrice),
                  quote: position.quoteAsset,
                })}
              </small>
            </div>
            <div>
              <span>{t('average.dialogReturns')}</span>
              <strong>{formatUsdt(plan.sellProceeds)}</strong>
              <small>{position.quoteAsset}</small>
            </div>
            <div>
              <span>{t('average.dialogCostBasis')}</span>
              <strong>{formatUsdt(totalCost)}</strong>
              <small>{position.quoteAsset}</small>
            </div>
            <div>
              <span>{t('average.pnlAtSell')}</span>
              <strong className={pnlClass(totalPnl)}>
                {formatUsdtSigned(totalPnl)}
              </strong>
              <small>{formatPercent(totalPnlPct)}</small>
            </div>
          </div>

          <div
            className="fix-sell-list"
            role="table"
            aria-label={t('average.dialogTableAria', {
              asset: position.baseAsset,
            })}
          >
            <div className="fix-sell-head" role="row">
              <span role="columnheader">{t('average.dialogColOrder')}</span>
              <span role="columnheader">{t('average.dialogColEntry')}</span>
              <span role="columnheader">{t('average.dialogColCost')}</span>
              <span role="columnheader">{t('average.dialogColSell')}</span>
              <span role="columnheader">{t('average.dialogColPnl')}</span>
            </div>

            {deals.map((deal) => (
              <div
                className={`fix-sell-row${deal.isNew ? ' is-new' : ''}`}
                role="row"
                key={deal.id}
              >
                <div className="fix-sell-order" role="cell">
                  <span className="cell-label">
                    {t('average.dialogColOrder')}
                  </span>
                  <span className="fix-sell-market">
                    <AssetAvatar asset={position.baseAsset} size="sm" />
                    <span>
                      <span className="fix-sell-symbol">
                        <strong>{position.symbol}</strong>
                        {deal.isNew ? (
                          <span className="fix-sell-tag is-new">
                            {t('average.dialogTagNew')}
                          </span>
                        ) : deal.partialSold ? (
                          <span className="fix-sell-tag">
                            {t('positions.partiallySold')}
                          </span>
                        ) : null}
                      </span>
                      <small
                        title={
                          deal.openedAt !== null
                            ? formatDateTime(deal.openedAt)
                            : undefined
                        }
                      >
                        {deal.isNew
                          ? t('average.dialogBuyNow')
                          : deal.openedAt !== null
                            ? formatDate(deal.openedAt)
                            : '—'}
                        {' · '}
                        {formatQuantity(deal.quantity, position.baseAsset)}
                      </small>
                    </span>
                  </span>
                </div>

                <div className="fix-sell-figure" role="cell">
                  <span className="cell-label">
                    {t('average.dialogColEntry')}
                  </span>
                  <strong>{formatPrice(deal.entryPrice)}</strong>
                  <small>{position.quoteAsset}</small>
                </div>

                <div className="fix-sell-figure" role="cell">
                  <span className="cell-label">
                    {t('average.dialogColCost')}
                  </span>
                  <strong>{formatUsdt(deal.cost)}</strong>
                  <small>{position.quoteAsset}</small>
                </div>

                <div className="fix-sell-figure fix-sell-exit" role="cell">
                  <span className="cell-label">
                    {t('average.dialogColSell')}
                  </span>
                  <strong>
                    {formatQuantity(deal.quantity, position.baseAsset)}
                  </strong>
                  <small>
                    {t('average.dialogProceeds', {
                      amount: formatUsdt(deal.proceeds),
                      quote: position.quoteAsset,
                    })}
                  </small>
                </div>

                <div
                  className={`fix-sell-figure fix-sell-pnl ${pnlClass(deal.pnl)}`}
                  role="cell"
                >
                  <span className="cell-label">
                    {t('average.dialogColPnl')}
                  </span>
                  <strong>{formatUsdtSigned(deal.pnl)}</strong>
                  <small>{formatPercent(deal.pnlPct)}</small>
                </div>
              </div>
            ))}
          </div>

          <p className="fix-sell-explainer">
            {t(
              plan.buyRequired
                ? 'average.dialogExplainer'
                : 'average.dialogExplainerNoBuy',
            )}
          </p>
        </div>

        <div className="dialog-footer">
          <span className="dialog-footer-note">{t('average.fixNote')}</span>
          <div className="dialog-footer-actions">
            <button type="button" className="button button--ink" onClick={onClose}>
              {t('recoup.close')}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
