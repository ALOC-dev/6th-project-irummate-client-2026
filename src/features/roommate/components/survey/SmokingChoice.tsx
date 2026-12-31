import { Icon } from '@shared/ui';

import type { SurveyOption } from '../../config/surveyQuestions';
import type { SmokingStatus } from '../../model/surveyAnswers';

function SmokingIcon({ smoking }: { smoking: boolean }) {
  return (
    <span className="relative inline-flex size-14 items-center justify-center">
      <Icon name="cigarette" className="size-14" />
      {smoking ? null : <span aria-hidden="true" className="absolute h-[5px] w-16 -rotate-45 rounded-pill bg-current ring-3 ring-glass-input" />}
    </span>
  );
}

interface SmokingChoiceProps {
  label: string;
  options: readonly SurveyOption[];
  value: SmokingStatus | null;
  onChange(value: SmokingStatus): void;
}

// 흡연 쪽: 정사각형 버튼 두 개를 양쪽에 둔다. 고르면 파란 테두리와 옅은 바탕(완전 파란 채움은 피함).
export function SmokingChoice({ label, options, value, onChange }: SmokingChoiceProps) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-3">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value === 1 ? 1 : 0)}
            className={[
              'flex aspect-square flex-col items-center justify-center gap-3 rounded-card text-title-3 font-bold',
              'transition-[box-shadow,background-color,color] duration-[var(--duration-base)] ease-irum-out motion-reduce:transition-none',
              'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              selected
                ? 'bg-primary-soft text-primary-strong ring-2 ring-inset ring-primary'
                : 'bg-glass-card text-fg-body shadow-xs ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]',
            ].join(' ')}
          >
            <SmokingIcon smoking={option.value === 1} />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
