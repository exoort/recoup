import { useEffect, useRef } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import type { ExitMode, LotView, PositionView } from '../domain/types';
import { useI18n } from '../i18n';
import { AssetAvatar } from './AssetAvatar';

interface ReadyToRecoupDialogProps {
  positions: PositionView[];
  exitMode: ExitMode;
  onClose: () => void;
}

interface ReadyOrder {
  position: PositionView;
  lot: LotView;
}

export function ReadyToRecoupDialog({
  positions,
  exitMode,
  onClose,
}: ReadyToRecoupDialogProps) {
  const {
    t,
    counted,
    formatDate,
    formatDateTime,
    formatPrice,
    formatQuantity,
    formatUsdt,
  } = useI18n();
  const isProfitMode = exitMode === 'profit';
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

  const readyOrders: ReadyOrder[] = positions
    .flatMap((position) =>
      position.lots
        .filter((lot) => lot.isReady)
        .map((lot) => ({ position, lot })),
    )
    .sort(
      (left, right) =>
        right.lot.remainingCost - left.lot.remainingCost ||
        left.position.symbol.localeCompare(right.position.symbol),
    );
  const totalCashOut = readyOrders.reduce(
    (sum, order) => sum + (order.lot.cashOutAtCurrent ?? 0),
    0,
  );
  const assetCount = new Set(
    readyOrders.map((order) => order.position.symbol),
  ).size;
  const breakEvenReadyCount = readyOrders.filter(
    (order) => order.lot.isBreakEven,
  ).length;
  const hasBreakEvenFixes = breakEvenReadyCount > 0;
  const hasMixedReady =
    isProfitMode && hasBreakEvenFixes && breakEvenReadyCount < readyOrders.length;

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog recoup-dialog"
      aria-labelledby="recoup-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dialog-surface recoup-surface"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dialog-header">
          <div>
            <span className="dialog-icon dialog-icon--ready">
              <Sparkles size={19} />
            </span>
            <div>
              <h2 id="recoup-title">
                {t(
                  isProfitMode && hasBreakEvenFixes
                    ? 'recoup.titleMixed'
                    : isProfitMode
                      ? 'recoup.titleProfit'
                      : 'recoup.title',
                )}
              </h2>
              <p>{t(hasBreakEvenFixes ? 'recoup.subtitleFixes' : 'recoup.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label={t(
              isProfitMode && !hasBreakEvenFixes
                ? 'recoup.closeAriaProfit'
                : 'recoup.closeAria',
            )}
          >
            <X size={18} />
          </button>
        </div>

        <div className="dialog-body recoup-body">
          {readyOrders.length > 0 ? (
            <>
              <div className="recoup-summary">
                <span className="recoup-summary-icon">
                  <Sparkles size={17} />
                </span>
                <div className="recoup-summary-copy">
                  <span>
                    {t(
                      hasMixedReady
                        ? 'recoup.summaryLabelMixed'
                        : isProfitMode && !hasBreakEvenFixes
                          ? 'recoup.summaryLabelProfit'
                          : 'recoup.summaryLabel',
                    )}
                  </span>
                  <strong>{formatUsdt(totalCashOut)}</strong>
                </div>
                <span className="recoup-summary-meta">
                  {counted('common.order', readyOrders.length)} ·{' '}
                  {counted('common.asset', assetCount)}
                </span>
              </div>

              <div
                className="recoup-list"
                role="table"
                aria-label={t(
                  hasBreakEvenFixes
                    ? 'recoup.tableAriaMixed'
                    : isProfitMode
                      ? 'recoup.tableAriaProfit'
                      : 'recoup.tableAria',
                )}
              >
                <div className="recoup-head" role="row">
                  <span role="columnheader">{t('recoup.colOrder')}</span>
                  <span role="columnheader">{t('recoup.colEntry')}</span>
                  <span role="columnheader">{t('recoup.colMarket')}</span>
                  <span role="columnheader">{t('recoup.colSell')}</span>
                  <span role="columnheader">{t('recoup.colKeeps')}</span>
                </div>

                {readyOrders.map(({ position, lot }) => {
                  const entryPrice = lot.remainingCost / lot.remainingQty;
                  const recoversCost = lot.isBreakEven || !isProfitMode;

                  return (
                    <div className="recoup-row" role="row" key={lot.id}>
                      <div className="recoup-order" role="cell">
                        <span className="cell-label">{t('recoup.colOrder')}</span>
                        <span className="recoup-market">
                          <AssetAvatar asset={position.baseAsset} size="sm" />
                          <span>
                            <span className="recoup-symbol">
                              <strong>{position.symbol}</strong>
                              {lot.isBreakEven && (
                                <span className="fix-tag">{t('recoup.fixTag')}</span>
                              )}
                            </span>
                            <small title={formatDateTime(lot.openedAt)}>
                              {formatDate(lot.openedAt)} ·{' '}
                              {formatQuantity(lot.remainingQty, position.baseAsset)}
                            </small>
                          </span>
                        </span>
                      </div>

                      <div className="recoup-figure" role="cell">
                        <span className="cell-label">{t('recoup.colEntry')}</span>
                        <strong>{formatPrice(entryPrice)}</strong>
                        <small>{position.quoteAsset}</small>
                      </div>

                      <div className="recoup-figure" role="cell">
                        <span className="cell-label">{t('recoup.colMarket')}</span>
                        <strong>{formatPrice(lot.currentPrice)}</strong>
                        <small>{position.quoteAsset}</small>
                      </div>

                      <div className="recoup-figure recoup-sell" role="cell">
                        <span className="cell-label">{t('recoup.colSell')}</span>
                        <strong>
                          {formatQuantity(lot.sellQtyAtCurrent, position.baseAsset)}
                        </strong>
                        <small>
                          {t(recoversCost ? 'recoup.recoverBack' : 'recoup.profitBack', {
                            amount: formatUsdt(lot.cashOutAtCurrent),
                            quote: position.quoteAsset,
                          })}
                        </small>
                      </div>

                      <div className="recoup-figure" role="cell">
                        <span className="cell-label">{t('recoup.colKeeps')}</span>
                        <strong>
                          {formatQuantity(lot.remainingQtyAtCurrent, position.baseAsset)}
                        </strong>
                        <small>
                          {formatUsdt(lot.remainingValueAtCurrent)}{' '}
                          {position.quoteAsset}
                        </small>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="recoup-empty">
              <span className="recoup-empty-icon">
                <Check size={20} />
              </span>
              <h3>{t('recoup.emptyTitle')}</h3>
              <p>{t(isProfitMode ? 'recoup.emptyBodyProfit' : 'recoup.emptyBody')}</p>
            </div>
          )}
        </div>

        <div className="dialog-footer">
          <span className="dialog-footer-note">{t('recoup.note')}</span>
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
