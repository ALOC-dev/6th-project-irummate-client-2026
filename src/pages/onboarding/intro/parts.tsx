import type { CSSProperties } from 'react';

import { prefersReducedMotion } from './useTimeline';

export const SPRING = 'transition-[transform,opacity] duration-[var(--duration-spring)] motion-reduce:transition-none';
export const GLASS_CARD = 'bg-surface-card shadow-glass ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]';
/** 아바타를 겹칠 때 두르는 흰 테두리 */
export const AVATAR_RING = 'shadow-[0_0_0_2px_var(--color-white)]';
export const cx = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(' ');

export function Person({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <circle cx="12" cy="8" r="4.3" />
      <path d="M3.8 20.4c0-4.3 3.7-7.3 8.2-7.3s8.2 3 8.2 7.3c0 .7-.5 1.1-1.1 1.1H4.9c-.6 0-1.1-.4-1.1-1.1Z" />
    </svg>
  );
}


const EASE = {
  glide: 'var(--ease-irum-glide)',
  bounce: 'var(--ease-irum-bounce)',
  out: 'var(--ease-irum-out)',
  exit: 'var(--ease-irum-exit)',
} as const;

/** transform·opacity 전환 스타일. 움직임 줄이기 설정이면 전환 없이 바로 바뀐다. */
export function motion(ease: keyof typeof EASE, duration = 'var(--duration-spring)', delay = 0): CSSProperties {
  if (prefersReducedMotion()) return { transitionProperty: 'none' };
  return {
    transitionProperty: 'transform, opacity',
    transitionTimingFunction: EASE[ease],
    transitionDuration: duration,
    transitionDelay: delay ? `${delay}ms` : undefined,
  };
}
