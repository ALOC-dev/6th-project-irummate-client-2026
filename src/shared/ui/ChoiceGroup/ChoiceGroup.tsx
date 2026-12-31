import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

import { CheckMark } from '../CheckMark/CheckMark';

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
  /** column에서 제목 아래 한 줄 설명. */
  description?: ReactNode;
  disabled?: boolean;
}

export type ChoiceGroupLayout = 'row' | 'column';
export type ChoiceGroupSize = 'sm' | 'md';

export interface ChoiceGroupProps<T extends string> {
  label: string;
  labelHidden?: boolean;
  options: readonly ChoiceOption<T>[];
  /** 고른 값이 없으면 null. */
  value: T | null;
  onChange: (value: T) => void;
  /** row: 한 줄 세그먼트(성별). column: 한 줄에 하나씩 카드(설문). */
  layout?: ChoiceGroupLayout;
  /** row에서만 쓴다. sm은 MY 카드처럼 좁은 자리. */
  size?: ChoiceGroupSize;
  errorMessage?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

const ROW: Record<ChoiceGroupSize, { track: string; item: string }> = {
  sm: { track: 'h-10 rounded-[12px]', item: 'rounded-[9px] text-body-sm' },
  md: { track: 'h-12 rounded-control', item: 'rounded-[14px] text-body' },
};

/** 여러 선택지 중 하나를 고르는 라디오 그룹. 방향키로 옮기며 고른다. */
export function ChoiceGroup<T extends string>({
  label,
  labelHidden = false,
  options,
  value,
  onChange,
  layout = 'row',
  size = 'md',
  errorMessage,
  helperText,
  required,
  disabled,
  className,
}: ChoiceGroupProps<T>) {
  const baseId = useId();
  const labelId = `${baseId}-label`;
  const messageId = `${baseId}-message`;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.map((option) => !disabled && !option.disabled);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const focusIndex = selectedIndex >= 0 && enabled[selectedIndex] ? selectedIndex : enabled.indexOf(true);
  const message = errorMessage ?? helperText;
  const column = layout === 'column';

  const move = (from: number, step: 1 | -1) => {
    for (let k = 1; k <= options.length; k += 1) {
      const next = (from + step * k + options.length) % options.length;
      const option = options[next];
      if (option && enabled[next]) {
        refs.current[next]?.focus();
        onChange(option.value);
        return;
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      move(index, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(index, -1);
    }
  };

  const itemProps = (index: number, checked: boolean, option: ChoiceOption<T>) => ({
    ref: (node: HTMLButtonElement | null) => { refs.current[index] = node; },
    type: 'button' as const,
    role: 'radio',
    'aria-checked': checked,
    tabIndex: index === focusIndex ? 0 : -1,
    disabled: !enabled[index],
    onClick: () => { if (!checked) onChange(option.value); },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => handleKeyDown(event, index),
  });

  const groupProps = {
    role: 'radiogroup',
    'aria-labelledby': labelId,
    'aria-describedby': message ? messageId : undefined,
    'aria-invalid': errorMessage ? true : undefined,
    'aria-required': required || undefined,
    'aria-disabled': disabled || undefined,
  };

  const n = Math.max(1, options.length);

  return (
    <div className={['flex flex-col gap-2', className].filter(Boolean).join(' ')}>
      <span id={labelId} className={labelHidden ? 'sr-only' : 'text-body-sm font-medium text-fg-body'}>
        {label}
        {required ? <span aria-hidden="true" className="ml-0.5 text-fg-brand">*</span> : null}
      </span>

      {column ? (
        <div {...groupProps} className="flex flex-col gap-2.5">
          {options.map((option, index) => {
            const checked = index === selectedIndex;
            return (
              <button
                key={option.value}
                {...itemProps(index, checked, option)}
                className={[
                  'group relative flex min-h-15 w-full items-center gap-3 overflow-hidden rounded-[20px] px-4.5 py-3 text-left ring-inset',
                  'bg-surface-card [backdrop-filter:var(--glass-filter)] transition-[box-shadow,transform] duration-[var(--duration-base)] ease-irum-out',
                  'active:scale-[0.985] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40',
                  errorMessage && !checked
                    ? 'shadow-xs ring-[1.5px] ring-danger'
                    : 'shadow-[var(--glass-highlight),var(--shadow-xs)] ring-1 ring-glass-edge',
                ].join(' ')}
              >
                <span
                  aria-hidden="true"
                  className={[
                    'pointer-events-none absolute inset-0 origin-left bg-(--color-blue-100)',
                    'transition-[scale,opacity] duration-[var(--duration-spring)] ease-irum-glide motion-reduce:transition-none',
                    checked ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0',
                  ].join(' ')}
                  style={checked ? undefined : { transition: 'opacity 220ms ease-out, scale 0ms linear 220ms' }}
                />
                <span className="relative min-w-0 flex-1">
                  <span className={[
                    'block text-body tracking-irum-normal transition-colors duration-[var(--duration-base)]',
                    checked ? 'font-semibold text-primary-strong' : 'font-medium text-fg-strong',
                  ].join(' ')}>
                    {option.label}
                  </span>
                  {option.description ? (
                    <span className="mt-0.5 block text-caption break-keep text-fg-muted">{option.description}</span>
                  ) : null}
                </span>
                <CheckMark checked={checked} className="relative size-6" />
              </button>
            );
          })}
        </div>
      ) : (
        <div
          {...groupProps}
          className={[
            'relative grid gap-1 p-1 ring-inset [backdrop-filter:var(--glass-filter)]',
            'bg-glass-soft transition-shadow duration-[var(--duration-base)]',
            errorMessage ? 'ring-[1.5px] ring-danger' : 'ring-1 ring-glass-edge',
            ROW[size].track,
          ].join(' ')}
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
        >
          <span
            aria-hidden="true"
            className={[
              'pointer-events-none absolute inset-y-1 left-1 bg-primary shadow-brand',
              'transition-[transform,opacity] duration-[var(--duration-spring)] ease-irum-bounce motion-reduce:transition-none',
              selectedIndex < 0 ? 'opacity-0' : 'opacity-100',
              ROW[size].item,
            ].join(' ')}
            style={{
              width: `calc((100% - ${8 + 4 * (n - 1)}px) / ${n})`,
              transform: `translateX(calc(${Math.max(0, selectedIndex)} * (100% + 4px)))`,
            }}
          />
          {options.map((option, index) => {
            const checked = index === selectedIndex;
            return (
              <button
                key={option.value}
                {...itemProps(index, checked, option)}
                className={[
                  'relative z-[1] flex items-center justify-center px-2 transition-colors duration-[var(--duration-slow)] ease-irum-out',
                  'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-40',
                  checked ? 'font-semibold text-fg-on-brand' : 'font-medium text-fg-subtle',
                  ROW[size].item,
                ].join(' ')}
              >
                <span className="min-w-0 truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {message ? (
        <p id={messageId} className={['text-caption', errorMessage ? 'text-danger' : 'text-fg-muted'].join(' ')}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
