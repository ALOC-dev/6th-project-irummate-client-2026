import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  leading?: ReactNode;
  count?: number;
  /** 선택됐을 때의 배경. 비우면 기본 파란색. 예: 'bg-mint-600' */
  selectedTone?: string;
}

// 온보딩 선택지(ChoiceGroup)와 같은 움직임: 고르면 740ms 동안 살짝 튕기며 차오르고, 풀면 220ms 만에 빠르게 사라진다.
// 움직임 값(--duration-spring, --ease-irum-bounce)은 공통 UI PR(#59)에서 들어온다. 그 전에는 비슷한 기존 값으로 대신한다.
const FILL_IN = 'duration-[var(--duration-spring,740ms)] ease-[var(--ease-irum-bounce,var(--ease-irum-spring))]';
const FILL_OUT = 'duration-[220ms] ease-out';

export function FilterChip({
  selected = false,
  leading,
  count,
  selectedTone = 'bg-primary shadow-brand',
  className,
  children,
  type = 'button',
  ...props
}: FilterChipProps) {
  const classes = [
    'relative isolate inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-pill px-4 text-body-sm font-semibold',
    'bg-surface-card [backdrop-filter:var(--glass-filter)] ring-1 ring-inset',
    'transition-[color,box-shadow,transform] duration-[var(--duration-slow)] ease-irum-out motion-reduce:transition-none',
    'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] active:scale-[var(--press-scale)]',
    selected ? 'text-fg-on-brand ring-transparent' : 'text-fg-body shadow-xs ring-glass-edge hover:bg-glass-soft',
    className,
  ].filter(Boolean).join(' ');

  return (
    <button {...props} type={type} className={classes} aria-pressed={selected}>
      <span
        aria-hidden="true"
        data-chip-fill=""
        className={[
          'pointer-events-none absolute inset-0 -z-10 rounded-pill transition-[scale,opacity] motion-reduce:transition-none',
          selectedTone,
          selected ? `scale-100 opacity-100 ${FILL_IN}` : `scale-75 opacity-0 ${FILL_OUT}`,
        ].join(' ')}
      />
      {leading ? <span aria-hidden="true" className="inline-flex items-center">{leading}</span> : null}
      <span>{children}</span>
      {typeof count === 'number' ? (
        <span className={['transition-colors duration-[var(--duration-slow)] ease-irum-out', selected ? 'text-fg-on-brand' : 'text-fg-brand'].join(' ')}>{count}</span>
      ) : null}
    </button>
  );
}
