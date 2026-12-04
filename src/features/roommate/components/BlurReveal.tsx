import { useEffect, useRef, type ReactNode } from 'react';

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
  const content = useRef<HTMLDivElement>(null);
  // 사용자가 공개 버튼을 눌러 공개된 직후에만 true. 처음부터 공개되어 있던 카드는 포커스를 가져가지 않는다.
  const justRevealed = useRef(false);

  // 공개 버튼이 사라지면 포커스가 문서 처음으로 돌아가므로, 공개된 카드 안의 첫 버튼(프로필로 이동)으로 옮긴다.
  useEffect(() => {
    if (!revealed || !justRevealed.current) return;
    justRevealed.current = false;
    content.current?.querySelector<HTMLElement>('button')?.focus();
  }, [revealed]);

  return (
    <div className="relative">
      <div
        ref={content}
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
          onClick={() => {
            justRevealed.current = true;
            onReveal();
          }}
          aria-label={revealLabel}
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-card text-body font-bold text-fg-brand focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
        >
          <span aria-hidden="true">{MATCH_COPY.revealHint}</span>
        </button>
      )}
    </div>
  );
}
