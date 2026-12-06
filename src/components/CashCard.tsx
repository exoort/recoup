import { ArrowUpRight, Banknote, Wallet } from 'lucide-react';
import { useI18n } from '../i18n';

interface CashCardProps {
  available: number;
  reserve: number;
  onOpenPlan: () => void;
}

export function CashCard({ available, reserve, onOpenPlan }: CashCardProps) {
  const { t, formatUsdt } = useI18n();
  const deployable = Math.max(0, available - reserve);

  return (
    <section className="cash-card">
      <div className="cash-card-top">
        <div className="card-kicker">
          <Wallet size={15} strokeWidth={2} />
          {t('cash.kicker')}
        </div>
        <span className="cash-card-currency">{t('common.stablecoinsShort')}</span>
      </div>

      <div className="cash-amount">{available > 0 ? formatUsdt(available) : '—'}</div>

      {available > 0 ? (
        <div className="cash-breakdown">
          <div>
            <span>{t('cash.inReserve')}</span>
            <strong>{formatUsdt(reserve)}</strong>
          </div>
          <div>
            <span>{t('common.deployable')}</span>
            <strong>{formatUsdt(deployable)}</strong>
          </div>
        </div>
      ) : (
        <p className="cash-empty-copy">{t('cash.empty')}</p>
      )}

      <button type="button" className="cash-card-action" onClick={onOpenPlan}>
        <span>
          <Banknote size={16} />
          {available > 0 ? t('cash.openPlan') : t('cash.setBudget')}
        </span>
        <ArrowUpRight size={18} />
      </button>
    </section>
  );
}
