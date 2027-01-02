import { useId } from 'react';

import { SURVEY_COPY } from '../../config/surveyCopy';

interface IntroduceFieldProps {
  label: string;
  value: string;
  maxLength: number;
  disabled?: boolean;
  onChange(value: string): void;
}

// 자기소개 여러 줄 입력칸. TextField와 같은 모양에, 입력 커서가 테두리에 붙지 않게 안쪽 여백을 넉넉히 둔다.
// 공통 입력칸(TextField)은 한 줄만 받아 이 화면에 둔다. 두 번째 쓰는 곳이 생기면 shared/ui로 옮긴다.
export function IntroduceField({ label, value, maxLength, disabled = false, onChange }: IntroduceFieldProps) {
  const id = useId();
  const countId = `${id}-count`;
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        maxLength={maxLength}
        rows={8}
        disabled={disabled}
        placeholder={SURVEY_COPY.introducePlaceholder}
        aria-describedby={countId}
        onChange={(event) => onChange(event.target.value)}
        className={[
          'block min-h-56 w-full resize-none rounded-control bg-glass-input px-5 py-4 text-input leading-6 text-fg-strong shadow-xs',
          'ring-1 ring-inset ring-glass-edge placeholder:text-fg-subtle',
          'focus:outline-none focus:shadow-[var(--focus-ring)] focus:ring-border-focus',
          'disabled:opacity-60',
          'transition-[box-shadow] duration-[var(--duration-fast)] ease-irum-out',
        ].join(' ')}
      />
      <p id={countId} className="m-0 mt-2 text-right text-caption tabular-nums text-fg-subtle">
        {value.length}/{maxLength}
      </p>
    </div>
  );
}
