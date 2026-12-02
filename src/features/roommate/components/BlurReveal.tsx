import type { ReactNode } from 'react';

import { MATCH_COPY } from '../config/matchCopy';

interface BlurRevealProps {
  revealed: boolean;
  onReveal(): void;
  // 공개 버튼이 읽힐 이름. 예: '1번째 추천 카드 확인하기'
  revealLabel: string;
  children: ReactNode;
}

// 오늘의 추천 카드를 흐리게 가렸다가 누르면 보인다(v1.6 BlurReveal).
// 가려진 동안에는 내용(이름 등)을 스크린리더도 읽지 않게 하고, 공개 버튼만 읽힌다.
export function BlurReveal({ revealed, onReveal, revealLabel, children }: BlurRevealProps) {
  return (
    <div className="relative">
      <div
        aria-hidden={!revealed}
        inert={!revealed}
        className={[
          'transition-[filter,opacity] duration-500 ease-irum-out motion-reduce:transition-none',
          revealed ? '' : 'pointer-events-none select-none opacity-80 blur-[14px]',
        ].join(' ')}
      >
        {children}
      </div>
      {revealed ? null : (
        <button
          type="button"
          onClick={onReveal}
          aria-label={revealLabel}
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-card text-body font-bold text-fg-brand focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
        >
          <span aria-hidden="true">{MATCH_COPY.revealHint}</span>
        </button>
      )}
    </div>
  );
}
