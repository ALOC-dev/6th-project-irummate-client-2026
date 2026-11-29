import { useEffect, useRef, type ReactNode } from 'react';

export interface ToastProps {
  open: boolean;
  children: ReactNode;
  onDismiss?: () => void;
  duration?: number;
  position?: 'page' | 'above-nav';
  /** 바탕색. neutral은 어두운 유리(기본), brand는 브랜드 파란색이다. */
  tone?: 'neutral' | 'brand';
}

export function Toast({ open, children, onDismiss, duration = 2200, position = 'page', tone = 'neutral' }: ToastProps) {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => onDismissRef.current?.(), duration);
    return () => window.clearTimeout(timer);
  }, [duration, open]);

  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'pointer-events-none fixed left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-pill px-4 py-2.5 text-center text-body-sm font-semibold text-fg-on-brand',
        tone === 'brand' ? 'bg-primary shadow-[var(--shadow-brand)]' : 'bg-glass-dark shadow-lg',
        position === 'above-nav' ? 'bottom-[calc(var(--bottom-nav-clearance)+0.75rem)]' : 'bottom-[calc(1.25rem+var(--safe-area-bottom))]',
      ].join(' ')}
    >
      {children}
    </div>
  );
}
