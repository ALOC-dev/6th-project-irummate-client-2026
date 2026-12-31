import { useState, type ReactNode } from 'react';

/** 단체 채팅에서 차단한 사람의 메시지. 일정 변경처럼 꼭 봐야 할 때는 눌러서 펼친다. */
export function BlockedMessage({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  if (shown) return children;
  return (
    <button
      type="button"
      aria-label="차단한 사용자의 메시지예요. 눌러서 보기"
      className="my-1 min-h-8 self-center rounded-pill px-3 text-caption text-fg-subtle active:opacity-60 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
      onClick={() => setShown(true)}
    >
      차단한 사용자의 메시지예요
    </button>
  );
}
