import {
  ArrowRight,
  Check,
  FileSpreadsheet,
  LockKeyhole,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n';

interface EmptyStateProps {
  onImport: () => void;
  onLoadDemo: () => void;
  demoLoading: boolean;
}

export function EmptyState({ onImport, onLoadDemo, demoLoading }: EmptyStateProps) {
  const { t, formatQuantity, formatUsdt } = useI18n();

  return (
    <div className="empty-grid">
      <section className="empty-main">
        <div className="empty-eyebrow">
          <span>{t('empty.startHere')}</span>
          <span className="empty-eyebrow-line" />
        </div>
        <h2>{t('empty.title')}</h2>
        <p className="empty-lede">{t('empty.lede')}</p>

        <button type="button" className="drop-zone" onClick={onImport}>
          <span className="drop-zone-icon">
            <Upload size={23} strokeWidth={1.9} />
          </span>
          <span className="drop-zone-copy">
            <strong>{t('empty.dropTitle')}</strong>
            <span>{t('empty.dropSub')}</span>
          </span>
          <ArrowRight size={19} className="drop-zone-arrow" />
        </button>

        <div className="empty-secondary">
          <button
            type="button"
            className="button button--soft"
            onClick={onLoadDemo}
            disabled={demoLoading}
          >
            <Sparkles size={16} />
            {demoLoading ? t('empty.demoLoading') : t('empty.demo')}
          </button>
          <span className="empty-privacy">
            <LockKeyhole size={13} /> {t('empty.processedLocally')}
          </span>
        </div>

        <div className="empty-steps">
          <div>
            <span>01</span>
            <p>
              <strong>{t('empty.step1.title')}</strong>
              {t('empty.step1.body')}
            </p>
          </div>
          <div>
            <span>02</span>
            <p>
              <strong>{t('empty.step2.title')}</strong>
              {t('empty.step2.body')}
            </p>
          </div>
          <div>
            <span>03</span>
            <p>
              <strong>{t('empty.step3.title')}</strong>
              {t('empty.step3.body')}
            </p>
          </div>
        </div>
      </section>

      <aside className="empty-preview" aria-label={t('empty.previewAria')}>
        <div className="preview-orbit preview-orbit--one" aria-hidden="true" />
        <div className="preview-orbit preview-orbit--two" aria-hidden="true" />
        <div className="preview-card">
          <div className="preview-card-head">
            <div>
              <span className="preview-label">{t('empty.preview.exampleOrder')}</span>
              <strong>BTC / USDT</strong>
            </div>
            <span className="preview-ready">
              <Check size={12} strokeWidth={3} /> {t('empty.preview.targetHit')}
            </span>
          </div>

          <div className="preview-amount">
            <span>{t('empty.preview.originalCost')}</span>
            <strong>{formatUsdt(1200)}</strong>
            <small>USDT</small>
          </div>

          <div className="preview-line">
            <span>{t('empty.preview.bought')}</span>
            <strong>{formatQuantity(0.0321, 'BTC')}</strong>
          </div>
          <div className="preview-line">
            <span>{t('empty.preview.target')}</span>
            <strong>+20%</strong>
          </div>

          <div className="preview-divider" />

          <div className="preview-recovery">
            <span className="preview-recovery-icon">
              <FileSpreadsheet size={17} />
            </span>
            <div>
              <span>{t('empty.preview.sellToRecover')}</span>
              <strong>{formatQuantity(0.02675, 'BTC')}</strong>
            </div>
            <span className="preview-recovery-value">
              ≈ {formatUsdt(1200)} USDT
            </span>
          </div>

          <div className="preview-footer">
            <span>{t('empty.preview.stillYours')}</span>
            <strong>
              {formatQuantity(0.00535, 'BTC')}{' '}
              <small>{t('empty.preview.upside')}</small>
            </strong>
          </div>
        </div>
        <p className="preview-footnote">{t('empty.preview.footnote')}</p>
      </aside>
    </div>
  );
}
