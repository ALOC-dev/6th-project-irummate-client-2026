import { useLayoutEffect, useRef, type ReactNode } from 'react';

// 기다리던 점 말풍선의 높이. 답 말풍선이 이 크기에서 커지기 시작한다.
const TYPING_HEIGHT = 42;
const MAX_START_SCALE = 0.5;

/** 이룸봇의 답 말풍선: 점이 있던 작은 말풍선에서 제 크기로 커지며 열린다. */
export function BotAnswerReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // offsetHeight는 확대·축소의 영향을 받지 않는 제 크기다.
    const scale = Math.min(MAX_START_SCALE, TYPING_HEIGHT / Math.max(element.offsetHeight, 1));
    element.style.setProperty('--bubble-from', String(scale));
    element.parentElement?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, []);

  return (
    <div ref={ref} className="origin-top-left animate-irum-bubble-grow motion-reduce:animate-none [&>p]:animate-irum-ink motion-reduce:[&>p]:animate-none">
      {children}
    </div>
  );
}
