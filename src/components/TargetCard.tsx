import type { CSSProperties } from 'react';
import { Crosshair, Target, Wrench } from 'lucide-react';
import type { ExitMode } from '../domain/types';
import { useI18n } from '../i18n';
import { NumberField } from './NumberField';

interface TargetCardProps {
  value: number;
  exitMode: ExitMode;
  onChange: (value: number) => void;
  onChangeExitMode: (mode: ExitMode) => void;
  readyLotCount: number;
  lotCount: number;
  breakEvenLotCount: number;
  onClearBreakEvenLots: () => void;
}

const PRESETS = [10, 20, 50];

export function TargetCard({
  value,
  exitMode,
  onChange,
  onChangeExitMode,
  readyLotCount,
  lotCount,
  breakEvenLotCount,
  onClearBreakEvenLots,
}: TargetCardProps) {
  const { t, formatPercent } = useI18n();
  const rangeValue = Math.min(100, Math.max(5, value));
  const rangeProgress = ((rangeValue - 5) / 95) * 100;
  const targetDigits = Math.max(2, String(value).length);
  const targetInputWidth = `${Math.min(5.2, targetDigits + 0.4)}ch`;
  const isProfitMode = exitMode === 'profit';

  return (
    <section className="target-card">
      <div className="target-glow" aria-hidden="true" />
      <div className="card-kicker card-kicker--inverse">
        <Target size={15} strokeWidth={2} />
        {t(isProfitMode ? 'target.kickerProfit' : 'target.kicker')}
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

      <div className="exit-mode" role="group" aria-label={t('target.modeAria')}>
        <span className="exit-mode-label">{t('target.modeLabel')}</span>
        <div className="exit-mode-options">
          <button
            type="button"
            className={`exit-mode-button${!isProfitMode ? ' is-active' : ''}`}
            onClick={() => onChangeExitMode('recover')}
            aria-pressed={!isProfitMode}
          >
            {t('target.modeRecover')}
          </button>
          <button
            type="button"
            className={`exit-mode-button${isProfitMode ? ' is-active' : ''}`}
            onClick={() => onChangeExitMode('profit')}
            aria-pressed={isProfitMode}
          >
            {t('target.modeProfit')}
          </button>
        </div>
      </div>

      <p className="target-explainer">
        {t(isProfitMode ? 'target.explainerProfit' : 'target.explainer')}
      </p>

      {breakEvenLotCount > 0 && (
        <div className="target-fix-note">
          <span>
            <Wrench size={13} />
            {t('target.fixNote', { count: breakEvenLotCount })}
          </span>
          <button
            type="button"
            className="link-button link-button--muted"
            onClick={onClearBreakEvenLots}
          >
            {t('target.clearFixes')}
          </button>
        </div>
      )}

      <div className="target-status">
        <span className="target-status-icon">
          <Crosshair size={16} />
        </span>
        <span>
          {readyLotCount > 0 ? (
            breakEvenLotCount > 0 && isProfitMode ? (
              t('target.readyMixed', {
                ready: readyLotCount,
                total: lotCount,
              })
            ) : (
              t(isProfitMode ? 'target.readyProfit' : 'target.ready', {
                ready: readyLotCount,
                total: lotCount,
              })
            )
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
