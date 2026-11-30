import { useEffect, useId, useState, type CSSProperties } from 'react';

import { cx, SPRING } from './parts';
import { prefersReducedMotion, useTimeline } from './useTimeline';

const MATCH_DELAYS = [520, 560, 900] as const;
const TARGET = 92;
const HEART = 'M60 98s-24-14.6-30.6-29.7C24.8 57.4 31.6 45 43.6 45c6.6 0 11.4 3.5 16.4 9.5 5-6 9.8-9.5 16.4-9.5 12 0 18.8 12.4 14.2 23.3C84 83.4 60 98 60 98Z';
const HEART_TOP = 45;
const HEART_BOTTOM = 98;

export function MatchScene({ active }: { active: boolean }) {
  const id = useId().replace(/:/g, '');
  const step = useTimeline(active, MATCH_DELAYS);
  const percent = useCountUp(step >= 3 ? TARGET : 0, 1400);
  const level = HEART_BOTTOM - ((HEART_BOTTOM - HEART_TOP + 6) * percent) / 100;

  const person = (side: 'left' | 'right'): CSSProperties => {
    const sign = side === 'left' ? -1 : 1;
    return {
      transform: step >= 0 ? 'translateX(0)' : `translateX(${sign * 46}px)`,
      opacity: step >= 0 ? 1 : 0,
    };
  };
  const arm = (side: 'left' | 'right'): CSSProperties => ({
    transform: step >= 1 ? 'rotate(0deg) scaleX(1)' : `rotate(${side === 'left' ? 34 : -34}deg) scaleX(0.35)`,
    opacity: step >= 1 ? 1 : 0,
    transformOrigin: side === 'left' ? '66px 60px' : '134px 60px',
    transformBox: 'view-box',
  });

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <div
        className={cx('relative ease-irum-bounce', SPRING)}
        style={{ transform: step >= 3 ? 'translateY(0) scale(1)' : 'translateY(16px) scale(0.7)', opacity: step >= 3 ? 1 : 0 }}
      >
        <svg viewBox="0 0 120 110" className="h-[112px] w-[122px] overflow-visible">
          <defs>
            <clipPath id={`${id}-heart`}>
              <path d={HEART} />
            </clipPath>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--color-blue-400)' }} />
              <stop offset="1" style={{ stopColor: 'var(--color-primary-strong)' }} />
            </linearGradient>
          </defs>
          <path
            style={{ fill: 'var(--color-blue-100)' }}
            d="M54.6 6.4a8.6 8.6 0 0 1 10.8 0l46 37.6c3.2 2.6 1.4 7.8-2.7 7.8H102v46.4c0 5.3-4.3 9.6-9.6 9.6H27.6c-5.3 0-9.6-4.3-9.6-9.6V51.8h-6.7c-4.1 0-5.9-5.2-2.7-7.8l46-37.6Z"
          />
          <path d={HEART} style={{ fill: 'var(--color-white)' }} />
          <g clipPath={`url(#${id}-heart)`}>
            <g style={{ transform: `translateY(${level}px)` }}>
              <g className="animate-irum-wave motion-reduce:animate-none">
                <path
                  fill={`url(#${id}-fill)`}
                  d="M0 3c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6c7.5 0 7.5-6 15-6s7.5 6 15 6V80H0Z"
                />
              </g>
            </g>
          </g>
        </svg>
      </div>
      <p
        className={cx('mt-1 flex items-baseline gap-1.5 ease-irum-glide', SPRING)}
        style={{ transform: step >= 3 ? 'translateY(0)' : 'translateY(8px)', opacity: step >= 3 ? 1 : 0 }}
      >
        <span className="text-body-sm font-medium text-fg-muted">생활 궁합</span>
        <span className="min-w-[3ch] text-title-3 font-semibold tabular-nums text-fg-brand">{percent}%</span>
      </p>
      <svg viewBox="0 0 200 112" className="mt-2 h-[104px] w-[186px] overflow-visible">
        <g className={cx('ease-irum-glide', SPRING)} style={person('left')}>
          <circle cx="52" cy="26" r="15" style={{ fill: 'var(--color-primary)' }} />
          <path d="M24 112V78c0-15.5 12.5-28 28-28s28 12.5 28 28v34Z" style={{ fill: 'var(--color-primary)' }} />
        </g>
        <g className={cx('ease-irum-glide', SPRING)} style={person('right')}>
          <circle cx="148" cy="26" r="15" style={{ fill: 'var(--color-blue-400)' }} />
          <path d="M120 112V78c0-15.5 12.5-28 28-28s28 12.5 28 28v34Z" style={{ fill: 'var(--color-blue-400)' }} />
        </g>
        <g className={step >= 2 ? 'animate-irum-shake motion-reduce:animate-none' : undefined} style={{ transformBox: 'view-box', transformOrigin: '100px 72px' }}>
          <g className="transition-[transform,opacity] duration-[var(--duration-spring)] ease-irum-bounce motion-reduce:transition-none" style={arm('left')}>
            <rect x="60" y="54" width="44" height="13" rx="6.5" transform="rotate(14 66 60)" style={{ fill: 'var(--color-primary)' }} />
          </g>
          <g className="transition-[transform,opacity] duration-[var(--duration-spring)] ease-irum-bounce motion-reduce:transition-none" style={arm('right')}>
            <rect x="96" y="54" width="44" height="13" rx="6.5" transform="rotate(-14 134 60)" style={{ fill: 'var(--color-blue-400)' }} />
          </g>
          <ellipse
            cx="100"
            cy="72"
            rx="11"
            ry="9"
            className="transition-opacity duration-300"
            style={{ fill: 'var(--color-primary-strong)', opacity: step >= 1 ? 1 : 0, transitionDelay: step >= 1 ? '380ms' : '0ms' }}
          />
        </g>
      </svg>
    </div>
  );
}

function useCountUp(target: number, duration: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target === 0) {
      setValue(0);
      return undefined;
    }
    if (prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function') {
      setValue(target);
      return undefined;
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}
