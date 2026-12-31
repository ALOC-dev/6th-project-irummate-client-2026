import { useId } from 'react';

import { GlassCard } from '@shared/ui';

import type { ConsentItem, ConsentKey } from '../config/terms';
import type { AgreementState } from '../model/agreement';
import { TermsIcon } from './TermsIcon';

export interface TermsChecklistProps {
  items: readonly ConsentItem[];
  state: AgreementState;
  allAgreed: boolean;
  onToggleAll(): void;
  onToggle(key: ConsentKey): void;
  // "보기": 페이지가 약관 시트를 연다(?doc=키)
  onView(key: ConsentKey): void;
}

// v1.6 ON-02의 "약관 전체 동의" 카드와 항목 줄. 줄 전체가 누르는 영역이고 "보기"는 따로 누른다.
// [필수]·[선택]은 색과 글자를 함께 써서 색만으로 구분하지 않는다. 체크 여부는 aria-checked로도 알린다.
export function TermsChecklist({ items, state, allAgreed, onToggleAll, onToggle, onView }: TermsChecklistProps) {
  const allHintId = useId();
  return (
    <div className="flex flex-col gap-6">
      <GlassCard padding="sm">
        <button
          type="button"
          role="checkbox"
          aria-checked={allAgreed}
          aria-describedby={allHintId}
          onClick={onToggleAll}
          className="flex w-full items-center gap-3 rounded-control text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
        >
          <TermsIcon
            name="circle-check"
            className={['size-6.5 shrink-0 transition-colors', allAgreed ? 'text-primary' : 'text-ink-300'].join(' ')}
          />
          <span className="text-title-3 font-bold tracking-irum-tight text-fg-strong">약관 전체 동의</span>
        </button>
        <p id={allHintId} className="mt-1.5 ml-9.5 text-caption text-fg-muted">
          선택 항목을 포함해 모든 약관에 동의해요
        </p>
      </GlassCard>

      <ul className="flex flex-col">
        {items.map((item) => {
          const checked = state[item.key];
          return (
            <li key={item.key} className="flex min-h-13 items-center gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => onToggle(item.key)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-control py-2 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
              >
                <TermsIcon
                  name="check"
                  className={['size-5 w-6.5 shrink-0 transition-colors', checked ? 'text-primary' : 'text-ink-300'].join(' ')}
                />
                <span className="text-body font-medium text-fg-body">
                  <span className={['font-bold', item.required ? 'text-primary-strong' : 'text-fg-subtle'].join(' ')}>
                    {item.required ? '[필수]' : '[선택]'}
                  </span>{' '}
                  {item.label}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onView(item.key)}
                aria-label={`${item.label} 보기`}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-control py-2 text-caption font-semibold text-fg-subtle focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
              >
                보기
                <TermsIcon name="chevron-right" className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
