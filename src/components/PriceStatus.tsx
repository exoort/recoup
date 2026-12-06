import { RefreshCw } from 'lucide-react';
import type { MarketStatus } from '../hooks/useMarketPrices';
import { useI18n, type MessageKey } from '../i18n';

interface PriceStatusProps {
  status: MarketStatus;
  updatedAt: number | null;
  error?: string | null;
  onRefresh: () => void;
  compact?: boolean;
}

const STATUS_KEYS: Record<MarketStatus, MessageKey> = {
  idle: 'price.waiting',
  loading: 'price.loading',
  live: 'price.live',
  stale: 'price.cached',
  error: 'price.unavailable',
};

export function PriceStatus({
  status,
  updatedAt,
  error,
  onRefresh,
  compact = false,
}: PriceStatusProps) {
  const { t, timeAgo } = useI18n();

  return (
    <div
      className={`price-status price-status--${status}${compact ? ' price-status--compact' : ''}`}
      title={error ?? undefined}
    >
      <span className="price-dot" aria-hidden="true" />
      <span>{t(STATUS_KEYS[status])}</span>
      {updatedAt && status !== 'idle' && (
        <span className="price-status-time">{timeAgo(updatedAt)}</span>
      )}
      {status !== 'idle' && (
        <button
          type="button"
          className="icon-button icon-button--tiny price-refresh"
          onClick={onRefresh}
          aria-label={t('price.refreshAria')}
          title={t('price.refreshTitle')}
        >
          <RefreshCw size={13} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}
