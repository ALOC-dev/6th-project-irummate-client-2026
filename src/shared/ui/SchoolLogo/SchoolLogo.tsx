import type { CSSProperties } from 'react';

import { LOGO_PATHS, LOGO_VIEWBOX } from './logoPaths';

export interface SchoolLogoProps {
  /** 보조 기술이 읽는 이름. 비우면 꾸밈으로 숨긴다. */
  label?: string;
  /** false면 떠다니는 움직임을 멈춘다(보이지 않는 슬라이드). */
  active?: boolean;
  /** 움직임 없이 그린다. */
  still?: boolean;
  className?: string;
}

// 학교 로고 색을 우리가 바꿔도 되는지 아직 확인하지 못해서 로고 자체는 흰색으로 둔다.
// 밝은 바탕에서도 모양이 보이도록 가장자리에 아주 옅은 파란 테두리(--logo-neon-edge)만 두르고, 뒤의 빛도 거의 보이지 않게 둔다.

/** 학교 로고를 흰색으로 그리고 아주 옅은 파란 빛을 두른다. 천천히 떠다닌다. */
export function SchoolLogo({ label, active = true, still = false, className }: SchoolLogoProps) {
  const motion: CSSProperties | undefined = active ? undefined : { animationPlayState: 'paused' };
  const shapes = LOGO_PATHS.map((shape) => <path key={shape.transform} d={shape.d} transform={shape.transform} />);

  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={['relative', className].filter(Boolean).join(' ')}
    >
      <svg
        viewBox={LOGO_VIEWBOX}
        className={[
          'absolute inset-0 size-full overflow-visible blur-[22px]',
          still ? 'opacity-10' : 'animate-irum-neon motion-reduce:animate-none motion-reduce:opacity-10',
        ].join(' ')}
        style={motion}
      >
        <g style={{ fill: 'var(--color-primary)' }}>{shapes}</g>
      </svg>
      <svg
        viewBox={LOGO_VIEWBOX}
        className={['relative block w-full overflow-visible', still ? '' : 'animate-irum-float will-change-transform motion-reduce:animate-none'].join(' ')}
        style={{ ...motion, filter: 'var(--logo-neon-edge)' }}
      >
        <g style={{ fill: 'var(--color-white)' }}>{shapes}</g>
      </svg>
    </div>
  );
}
