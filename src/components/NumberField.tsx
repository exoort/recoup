import {
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { clampNumber } from '../domain/format';
import { useI18n } from '../i18n';

interface NumberFieldProps {
  value: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  style?: CSSProperties;
}

export function NumberField({
  value,
  onChange,
  ariaLabel,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  placeholder,
  className,
  disabled = false,
  style,
}: NumberFieldProps) {
  const { formatNumber, parseNumber } = useI18n();
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const commit = (raw: string) => {
    const parsed = parseNumber(raw);
    onChange(clampNumber(parsed, min, max));
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    setDraft(Number.isFinite(value) ? String(value) : '');
    event.currentTarget.select();
  };

  const handleBlur = () => {
    setFocused(false);
    commit(draft);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.currentTarget.blur();
    }
  };

  const displayValue = !Number.isFinite(value)
    ? ''
    : Number.isInteger(value)
      ? formatNumber(value, { maximumFractionDigits: 0 })
      : formatNumber(value, { maximumFractionDigits: 8, useGrouping: true });

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      aria-label={ariaLabel}
      className={['number-field', className].filter(Boolean).join(' ')}
      style={style}
      value={focused ? draft : displayValue}
      placeholder={placeholder ?? '0'}
      disabled={disabled}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={(event) => {
        setDraft(event.target.value);
        commit(event.target.value);
      }}
      onKeyDown={handleKeyDown}
    />
  );
}
