import { useId } from 'react';

export interface CheckMarkProps {
  checked: boolean;
  className?: string;
}

/** 배경 없이 브랜드 색으로 채운 체크. 켜지면 왼쪽부터 그려지며 톡 튀어나온다. ChoiceGroup과 온보딩 소개 장면(잠금 해제)이 쓴다. */
export function CheckMark({ checked, className }: CheckMarkProps) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={[
        'shrink-0 overflow-visible transition-[scale,rotate,clip-path] motion-reduce:transition-none',
        checked ? 'scale-100 rotate-0 duration-[var(--duration-spring)] ease-irum-bounce' : 'scale-60 -rotate-12 duration-200 ease-out',
        className,
      ].filter(Boolean).join(' ')}
      style={{ clipPath: checked ? 'inset(-20% -20% -20% -20%)' : 'inset(-20% 120% -20% -20%)' }}
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--color-blue-400)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-primary-strong)' }} />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id}-g)`}
        d="M9.3 18.4a1.9 1.9 0 0 1-1.35-.56l-4.4-4.4a1.9 1.9 0 0 1 2.7-2.7l3.05 3.06 8.65-8.65a1.9 1.9 0 0 1 2.7 2.7l-10 10a1.9 1.9 0 0 1-1.35.55Z"
      />
    </svg>
  );
}
