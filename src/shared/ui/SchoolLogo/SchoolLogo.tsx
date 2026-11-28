import { useId, type CSSProperties } from 'react';

import { LOGO_BARS } from './logoBars';

export interface SchoolLogoProps {
  /** 보조 기술이 읽는 이름. 비우면 꾸밈으로 숨긴다. */
  label?: string;
  /** false면 떠다니는 움직임을 멈춘다(보이지 않는 슬라이드). */
  active?: boolean;
  /** 움직임 없이 그린다. */
  still?: boolean;
  className?: string;
}

/** 학교 로고를 브랜드 색으로 그린다. 뒤에 옅은 네온 빛을 두고 천천히 떠다닌다. */
export function SchoolLogo({ label, active = true, still = false, className }: SchoolLogoProps) {
  const id = useId().replace(/:/g, '');
  const motion: CSSProperties | undefined = active ? undefined : { animationPlayState: 'paused' };
  const bars = LOGO_BARS.map((bar) => <path key={bar.d} d={bar.d} />);

  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={['relative', className].filter(Boolean).join(' ')}
    >
      <svg
        viewBox="0 0 810 405"
        className={[
          'absolute inset-0 size-full overflow-visible blur-[22px]',
          still ? 'opacity-45' : 'animate-irum-neon motion-reduce:animate-none motion-reduce:opacity-45',
        ].join(' ')}
        style={motion}
      >
        <g style={{ fill: 'var(--color-blue-400)' }}>{bars}</g>
      </svg>
      <svg
        viewBox="0 0 810 405"
        className={['relative block w-full overflow-visible', still ? '' : 'animate-irum-float will-change-transform motion-reduce:animate-none'].join(' ')}
        style={motion}
      >
        <defs>
          <linearGradient id={`${id}-fill`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="810" y2="405">
            <stop offset="0" style={{ stopColor: 'var(--color-blue-400)' }} />
            <stop offset="0.55" style={{ stopColor: 'var(--color-primary)' }} />
            <stop offset="1" style={{ stopColor: 'var(--color-blue-700)' }} />
          </linearGradient>
        </defs>
        <g fill={`url(#${id}-fill)`}>{bars}</g>
      </svg>
    </div>
  );
}
