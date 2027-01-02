import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Icon } from '../Icon/Icon';

// 손가락의 절반만큼 따라 내려오고, 이 거리를 넘겨 놓으면 새로고침한다.
const RESISTANCE = 0.5;
const TRIGGER_PX = 56;
const MAX_PX = 96;
const LOCK_PX = 4;
// 응답이 아주 빨라도 새로고침했다는 것이 보이게 잠깐 머문다.
const MIN_SPIN_MS = 500;

export interface PullToRefreshProps {
  /** 새로 불러오기. 끝날 때까지 표시가 돈다. */
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}

/**
 * 화면 맨 위에서 아래로 당기면 새로고침한다. 당기는 동안은 React 상태를 바꾸지 않고 transform만 옮긴다.
 * 시트가 열려 있거나 맨 위가 아니면 평소대로 스크롤된다.
 */
export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(onRefresh);
  useEffect(() => {
    latest.current = onRefresh;
  });

  useEffect(() => {
    const content = contentRef.current;
    const mark = markRef.current;
    if (!content || !mark) return undefined;
    let start: { x: number; y: number } | null = null;
    let pulling = false;
    let busy = false;
    let disposed = false;
    let pulled = 0;

    const place = (distance: number, animate: boolean) => {
      pulled = distance;
      const transition = animate ? 'transform var(--duration-slow) var(--ease-irum-out), opacity var(--duration-slow)' : 'none';
      const progress = Math.min(distance / TRIGGER_PX, 1);
      content.style.transition = transition;
      mark.style.transition = transition;
      content.style.transform = distance > 0 ? `translate3d(0, ${distance}px, 0)` : '';
      mark.style.transform = `translate3d(0, ${distance - TRIGGER_PX}px, 0) rotate(${progress * 270}deg)`;
      mark.style.opacity = String(progress);
    };

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      const blocked = busy || event.touches.length !== 1 || window.scrollY > 0 || document.querySelector('[aria-modal="true"]');
      if (pulling) place(0, true);
      pulling = false;
      start = blocked || !touch ? null : { x: touch.clientX, y: touch.clientY };
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const dy = touch.clientY - start.y;
      if (!pulling) {
        const dx = Math.abs(touch.clientX - start.x);
        if (Math.max(dx, Math.abs(dy)) < LOCK_PX) return;
        // 위로 밀거나 옆으로 밀면, 또는 이미 스크롤이 시작됐으면 평소 동작에 맡긴다.
        if (dy <= dx || window.scrollY > 0 || !event.cancelable) {
          start = null;
          return;
        }
        pulling = true;
      }
      if (event.cancelable) event.preventDefault();
      place(Math.min(Math.max(0, dy) * RESISTANCE, MAX_PX), false);
    };
    const onEnd = (event: TouchEvent) => {
      if (!pulling) return;
      pulling = false;
      start = null;
      if (event.type === 'touchcancel' || pulled < TRIGGER_PX) {
        place(0, true);
        return;
      }
      busy = true;
      place(TRIGGER_PX, true);
      setRefreshing(true);
      const wait = new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS));
      void Promise.allSettled([latest.current(), wait]).then(() => {
        busy = false;
        if (disposed) return;
        setRefreshing(false);
        place(0, true);
      });
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    // 당길 때 브라우저의 튕김을 막아야 해서 passive가 아니다.
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      disposed = true;
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex h-14 items-center justify-center overflow-visible">
        <div ref={markRef} className="flex size-9 items-center justify-center rounded-pill bg-surface-card text-fg-brand opacity-0 shadow-sm">
          <Icon name="refresh" className={['size-4.5', refreshing ? 'animate-spin motion-reduce:animate-none' : ''].join(' ')} />
        </div>
      </div>
      <div ref={contentRef} aria-busy={refreshing || undefined}>{children}</div>
    </div>
  );
}
