import type { SurveyOption } from '../../config/surveyQuestions';
import type { SmokingStatus } from '../../model/surveyAnswers';

// 임시 그림: 담배(흡연)와 금지 표시가 있는 담배(비흡연) 선 아이콘. 그림이 정해지면 이 파일만 바꾼다.
function SmokingIcon({ smoking }: { smoking: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13h13v4H3z" />
      <path d="M19 13v4" />
      <path d="M21.5 13v4" />
      <path d="M17 9c0-1.7 1.3-2 1.3-3.5S17 3.5 17 3.5" />
      {smoking ? null : <path d="m3 3 18 18" />}
    </svg>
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
