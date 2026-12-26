import { useId, type CSSProperties } from 'react';

export const HEART = 'M60 98s-24-14.6-30.6-29.7C24.8 57.4 31.6 45 43.6 45c6.6 0 11.4 3.5 16.4 9.5 5-6 9.8-9.5 16.4-9.5 12 0 18.8 12.4 14.2 23.3C84 83.4 60 98 60 98Z';

/** 아래에서 위로 평평하게 차오르는 하트. levelStyle로 채움의 높이(translateY)를 옮긴다. */
export function MatchHeart({ levelStyle }: { levelStyle: CSSProperties }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="20 40 80 62"
      className="absolute top-2.5 left-0 h-[102px] w-[132px] overflow-visible drop-shadow-[0_14px_20px_var(--color-primary-soft-hover)]"
    >
      <defs>
        <clipPath id={`${id}-heart`}>
          <path d={HEART} />
        </clipPath>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--color-blue-300)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--color-blue-450)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-blue-600)' }} />
        </linearGradient>
      </defs>
      <path d={HEART} style={{ fill: 'var(--color-white)' }} />
      <g clipPath={`url(#${id}-heart)`}>
        <g style={levelStyle}>
          <rect width="140" height="80" fill={`url(#${id}-fill)`} />
        </g>
      </g>
      <path d={HEART} fill="none" strokeWidth="0.6" className="stroke-ink-900/6" />
    </svg>
  );
}
