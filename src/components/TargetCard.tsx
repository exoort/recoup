import type { CSSProperties } from 'react';
import { Crosshair, Target } from 'lucide-react';
import { useI18n } from '../i18n';
import { NumberField } from './NumberField';

interface TargetCardProps {
  value: number;
  onChange: (value: number) => void;
  readyLotCount: number;
  lotCount: number;
}

const PRESETS = [10, 20, 50];

export function TargetCard({ value, onChange, readyLotCount, lotCount }: TargetCardProps) {
  const { t, formatPercent } = useI18n();
  const rangeValue = Math.min(100, Math.max(5, value));
  const rangeProgress = ((rangeValue - 5) / 95) * 100;
  const targetDigits = Math.max(2, String(value).length);
  const targetInputWidth = `${Math.min(5.2, targetDigits + 0.4)}ch`;

  return (
    <section className="target-card">
      <div className="target-glow" aria-hidden="true" />
      <div className="card-kicker card-kicker--inverse">
        <Target size={15} strokeWidth={2} />
        {t('target.kicker')}
      </div>

      <div className="target-number-row">
        <span className="target-plus" aria-hidden="true">
          +
        </span>
        <NumberField
          value={value}
          onChange={onChange}
          min={0}
          max={500}
          ariaLabel={t('target.profitAria')}
          className="target-input"
          style={{ width: targetInputWidth }}
        />
        <span className="target-percent">%</span>
      </div>

      <input
        type="range"
        className="target-range"
        min="5"
        max="100"
        step="1"
        value={rangeValue}
        aria-label={t('target.adjustAria')}
        style={{ '--range-progress': `${rangeProgress}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />

      <div className="target-presets" aria-label={t('target.presetsAria')}>
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            className={`preset-button${value === preset ? ' is-active' : ''}`}
            onClick={() => onChange(preset)}
            aria-pressed={value === preset}
          >
            {preset}%
          </button>
        ))}
        <span className="target-custom-label">{t('target.orType')}</span>
      </div>

      <div className="target-card-rule" />

      <p className="target-explainer">{t('target.explainer')}</p>

      <div className="target-status">
        <span className="target-status-icon">
          <Crosshair size={16} />
        </span>
        <span>
          {readyLotCount > 0 ? (
            t('target.ready', { ready: readyLotCount, total: lotCount })
          ) : (
            t('target.nothingYet', {
              percent: formatPercent(value, { signed: false }),
            })
          )}
        </span>
      </div>
    </section>
  );
}
