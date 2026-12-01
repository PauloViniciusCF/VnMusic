import type { CSSProperties } from 'react';

interface SliderProps {
  value: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}

export function Slider({
  value,
  max,
  step = 0.01,
  onChange,
  ariaLabel,
  disabled = false,
  className = '',
}: SliderProps) {
  const safeMax = max > 0 ? max : 1;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  const percent = (clamped / safeMax) * 100;
  const style = { '--fill': `${percent}%` } as CSSProperties;

  return (
    <input
      type="range"
      min={0}
      max={safeMax}
      step={step}
      value={clamped}
      onChange={(event) => onChange(Number(event.target.value))}
      aria-label={ariaLabel}
      disabled={disabled}
      style={style}
      className={`slider ${className}`}
    />
  );
}
