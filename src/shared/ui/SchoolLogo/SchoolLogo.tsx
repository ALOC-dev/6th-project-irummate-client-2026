import { useEffect, useId, useState } from 'react';

import { LOGO_BARS } from './logoBars';

export interface SchoolLogoProps {
  /** 보조 기술이 읽는 이름. 비우면 꾸밈으로 숨긴다. */
  label?: string;
  /** true가 되면 막대가 하나씩 자리를 잡고, 그 뒤로 빛이 지나간다. false면 막대를 숨긴 상태로 둔다. */
  active?: boolean;
  /** 막대 등장 없이 처음부터 그린다. */
  still?: boolean;
  className?: string;
}

const STAGGER_MS = 26;

/** 학교 로고를 브랜드 색으로 그린다. */
export function SchoolLogo({ label, active = true, still = false, className }: SchoolLogoProps) {
  const id = useId().replace(/:/g, '');
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (!active || still) {
      setEntered(false);
      return undefined;
    }
    const timer = setTimeout(() => setEntered(true), 60);
    return () => clearTimeout(timer);
  }, [active, still]);

  const shown = still || entered;

  return (
    <svg
      viewBox="0 0 810 405"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={['overflow-visible', className].filter(Boolean).join(' ')}
    >
      <defs>
        <linearGradient id={`${id}-fill`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="810" y2="405">
          <stop offset="0" style={{ stopColor: 'var(--color-blue-400)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--color-primary)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-blue-700)' }} />
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--color-white)', stopOpacity: 0 }} />
          <stop offset="0.5" style={{ stopColor: 'var(--color-white)', stopOpacity: 0.38 }} />
          <stop offset="1" style={{ stopColor: 'var(--color-white)', stopOpacity: 0 }} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          {LOGO_BARS.map((bar) => <path key={bar.d} d={bar.d} />)}
        </clipPath>
      </defs>
      <g fill={`url(#${id}-fill)`}>
        {LOGO_BARS.map((bar, i) => (
          <path
            key={bar.d}
            d={bar.d}
            className="transition-[transform,opacity] ease-irum-glide motion-reduce:transition-none"
            style={{
              transform: shown ? 'translateY(0)' : `translateY(${bar.from === 'top' ? -46 : 46}px)`,
              opacity: shown ? 1 : 0,
              transitionDuration: still ? '0ms' : 'var(--duration-spring), 420ms',
              transitionDelay: shown && !still ? `${i * STAGGER_MS}ms` : '0ms',
            }}
          />
        ))}
      </g>
      {shown ? (
        <g clipPath={`url(#${id}-clip)`}>
          <rect
            x="0"
            y="-40"
            width="810"
            height="485"
            fill={`url(#${id}-sheen)`}
            className="animate-irum-sheen motion-reduce:hidden"
            style={{ transformBox: 'fill-box', animationDelay: `${LOGO_BARS.length * STAGGER_MS + 500}ms`, animationFillMode: 'backwards' }}
          />
        </g>
      ) : null}
    </svg>
  );
}
