import { AlertTriangle, ReceiptText } from 'lucide-react';
import type { SellOrderView } from '../domain/types';
import { useI18n } from '../i18n';
import { AssetAvatar } from './AssetAvatar';

interface SellOrdersPanelProps {
  sells: SellOrderView[];
}

const EPSILON = 1e-12;

export function SellOrdersPanel({ sells }: SellOrdersPanelProps) {
  const {
    t,
    plural,
    formatDate,
    formatDateTime,
    formatPercent,
    formatPrice,
    formatQuantity,
    formatUsdt,
    formatUsdtSigned,
  } = useI18n();

  const sortedSells = [...sells].sort(
    (left, right) => right.soldAt - left.soldAt || right.id.localeCompare(left.id),
  );
  const totalNetProceeds = sells.reduce((sum, sell) => sum + sell.netProceeds, 0);
  const realizedSells = sells.filter((sell) => sell.realizedPnl !== null);
  const totalRealizedPnl = realizedSells.reduce(
    (sum, sell) => sum + (sell.realizedPnl ?? 0),
    0,
  );
  const unmatchedCount = sells.filter((sell) => sell.unmatchedQty > EPSILON).length;
  const hasRealized = realizedSells.length > 0;

  return (
    <section className="sell-panel" aria-labelledby="sell-orders-title">
      <div className="section-heading">
        <div>
          <div className="section-kicker">
            <ReceiptText size={12} />
            {t('sells.kicker')}
          </div>
          <h2 id="sell-orders-title">
            {t('sells.title')} <span className="section-count">{sells.length}</span>
          </h2>
        </div>
        <div className="sell-totals">
          <span>
            <small>{t('sells.netProceedsLabel')}</small>
            <strong>{formatUsdt(totalNetProceeds)}</strong>
          </span>
          <span
            className={
              hasRealized && totalRealizedPnl !== 0
                ? totalRealizedPnl > 0
                  ? 'is-positive'
                  : 'is-negative'
                : undefined
            }
          >
            <small>{t('sells.realizedLabel')}</small>
            <strong>{hasRealized ? formatUsdtSigned(totalRealizedPnl) : '—'}</strong>
          </span>
        </div>
      </div>

      <p className="sell-panel-note">{t('sells.note')}</p>

      {unmatchedCount > 0 && (
        <div className="sell-panel-alert">
          <AlertTriangle size={14} />
          <span>{plural('sells.unmatchedNote', unmatchedCount)}</span>
        </div>
      )}

      <div className="sell-table" role="table" aria-label={t('sells.tableAria')}>
        <div className="sell-head" role="row">
          <span role="columnheader">{t('sells.colSold')}</span>
          <span role="columnheader">{t('sells.colMarket')}</span>
          <span role="columnheader">{t('sells.colPrice')}</span>
          <span role="columnheader">{t('sells.colProceeds')}</span>
          <span role="columnheader">{t('sells.colMatchedCost')}</span>
          <span role="columnheader">{t('sells.colRealizedPnl')}</span>
        </div>

        {sortedSells.map((sell) => {
          const realizedPct =
            sell.realizedPnl !== null && sell.matchedCost > EPSILON
              ? (sell.realizedPnl / sell.matchedCost) * 100
              : null;
          const isPositive = (sell.realizedPnl ?? 0) >= 0;

          return (
            <div
              className={`sell-row${sell.unmatchedQty > EPSILON ? ' is-unmatched' : ''}`}
              role="row"
              key={sell.id}
            >
              <div className="lot-cell sell-order" role="cell">
                <span className="cell-label">{t('sells.colSold')}</span>
                <strong>{formatQuantity(sell.quantity, sell.baseAsset)}</strong>
                <small title={formatDateTime(sell.soldAt)}>{formatDate(sell.soldAt)}</small>
              </div>

              <div className="lot-cell sell-market" role="cell">
                <span className="cell-label">{t('sells.colMarket')}</span>
                <span className="sell-market-name">
                  <AssetAvatar asset={sell.baseAsset} size="sm" />
                  <span>
                    <strong>{sell.symbol}</strong>
                    <small>{sell.quoteAsset}</small>
                  </span>
                </span>
              </div>

              <div className="lot-cell" role="cell">
                <span className="cell-label">{t('sells.colPrice')}</span>
                <strong>{formatPrice(sell.price)}</strong>
                <small>{sell.quoteAsset}</small>
              </div>

              <div className="lot-cell" role="cell">
                <span className="cell-label">{t('sells.colProceeds')}</span>
                <strong>{formatUsdt(sell.netProceeds)}</strong>
                <small>{sell.fee > 0 ? t('sells.afterFees') : sell.quoteAsset}</small>
              </div>

              <div className="lot-cell" role="cell">
                <span className="cell-label">{t('sells.colMatchedCost')}</span>
                <strong>{sell.matchedQty > EPSILON ? formatUsdt(sell.matchedCost) : '—'}</strong>
                {sell.unmatchedQty > EPSILON ? (
                  <small className="sell-unmatched">
                    {t('sells.unmatchedQty', {
                      quantity: formatQuantity(sell.unmatchedQty, sell.baseAsset),
                    })}
                  </small>
                ) : (
                  <small>{sell.quoteAsset}</small>
                )}
              </div>

              <div
                className={`lot-cell sell-pnl ${
                  sell.realizedPnl === null ? '' : isPositive ? 'is-positive' : 'is-negative'
                }`}
                role="cell"
              >
                <span className="cell-label">{t('sells.colRealizedPnl')}</span>
                <strong>{formatUsdtSigned(sell.realizedPnl)}</strong>
                <small>
                  {realizedPct !== null
                    ? formatPercent(realizedPct)
                    : t('sells.noCostBasis')}
                </small>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
