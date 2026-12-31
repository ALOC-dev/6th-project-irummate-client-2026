import { useEffect, useRef, useState, type ReactNode } from 'react';

import { usePresence } from '@shared/lib';

export interface ToastProps {
  open: boolean;
  children: ReactNode;
  onDismiss?: () => void;
  duration?: number;
  position?: 'page' | 'above-nav' | 'above-input';
  /** 바탕색. neutral은 어두운 유리(기본), brand는 브랜드 파란색이다. */
  tone?: 'neutral' | 'brand';
}

export function Toast({ open, children, onDismiss, duration = 2200, position = 'page', tone = 'neutral' }: ToastProps) {
  const onDismissRef = useRef(onDismiss);
  // 닫히는 동안 글이 비어도(부모가 문구를 지움) 마지막 글을 그대로 보여 준다.
  const [shown, setShown] = useState(children);
  if (open && shown !== children) setShown(children);
  const { present, closing, onAnimationEnd } = usePresence(open);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => onDismissRef.current?.(), duration);
    return () => window.clearTimeout(timer);
  }, [duration, open]);

  if (!present) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'pointer-events-none fixed left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-pill px-4 py-2.5 text-center text-body-sm font-semibold text-fg-on-brand',
        closing ? 'animate-irum-rise-out' : 'animate-irum-rise-in',
        'motion-reduce:animate-none',
        tone === 'brand' ? 'bg-primary shadow-[var(--shadow-brand)]' : 'bg-glass-dark shadow-lg',
        position === 'above-nav' ? 'bottom-[calc(var(--bottom-nav-clearance)+0.75rem)]'
          : position === 'above-input' ? 'bottom-[calc(5rem+var(--safe-area-bottom))]'
            : 'bottom-[calc(1.25rem+var(--safe-area-bottom))]',
      ].join(' ')}
      onAnimationEnd={onAnimationEnd}
    >
      {open ? children : shown}
    </div>
  );
}
