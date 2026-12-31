import type { CSSProperties } from 'react';

import { motion } from './parts';

export interface TapSteps {
  enter: number;
  press: number;
  tap: number;
  release: number;
  leave: number;
}

const DOT = 'bg-radial from-ink-900/34 via-ink-900/14 via-45% to-transparent to-72%';
const RIPPLE = 'bg-radial from-ink-900/18 via-ink-900/8 via-45% to-transparent to-70%';

/** 손가락 대신 회색 원으로 (x, y)를 누르는 모습. 누를 때 줄어들고 물결이 퍼진다. */
export function TapIndicator({ x, y, step, at }: { x: number; y: number; step: number; at: TapSteps }) {
  const shown = step >= at.enter && step < at.leave;
  const ripple: CSSProperties = step >= at.tap
    ? { ...motion('out', '550ms'), opacity: 0, transform: 'scale(1.9)' }
    : { transitionProperty: 'none', opacity: step >= at.press ? 0.9 : 0, transform: 'scale(0.35)' };

  return (
    <div className="pointer-events-none absolute inset-0 z-50">
      <span className={`absolute size-14 -ml-7 -mt-7 rounded-pill ${RIPPLE}`} style={{ left: x, top: y, ...ripple }} />
      <div
        className="absolute top-0 left-0"
        style={{
          ...motion(shown ? 'glide' : 'exit', 'var(--duration-slow)'),
          transform: step >= at.enter ? `translate(${x}px, ${y}px)` : `translate(${x + 14}px, ${y + 40}px)`,
          opacity: shown ? 1 : 0,
        }}
      >
        <span
          className={`absolute -top-[22px] -left-[22px] size-11 rounded-pill ${DOT}`}
          style={{
            ...(step >= at.press && step < at.release ? motion('out', 'var(--duration-fast)') : motion('bounce')),
            transform: step >= at.press && step < at.release ? 'scale(0.78)' : 'scale(1)',
          }}
        />
      </div>
    </div>
  );
}
