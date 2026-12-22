import type { CSSProperties } from 'react';

import { MateCategoryIcon, MateIcon } from '@features/mate-post';
import { Avatar } from '@shared/ui';

import { GLASS_CARD } from './MatchCard';
import { cx, motion } from './parts';

const RING = 'shadow-[0_0_0_2px_var(--color-white)]';

interface MatePostMockProps {
  style: CSSProperties;
  pressed: boolean;
  joined: boolean;
  counted: boolean;
}

/** 매이트 장의 떠 있는 모집 카드. [참여하기]를 누르면 참여 중으로 바뀌고 인원이 한 명 는다. */
export function MatePostMock({ style, pressed, joined, counted }: MatePostMockProps) {
  const swap = (on: boolean, ease: 'bounce' | 'exit'): CSSProperties => ({
    ...motion(ease, ease === 'exit' ? 'var(--duration-exit)' : undefined),
    opacity: on ? 1 : 0,
    transform: on ? 'none' : `translateY(${ease === 'exit' ? -6 : 6}px)`,
  });

  return (
    <div className={cx('absolute top-[150px] left-2 h-[132px] w-[304px] rounded-[24px]', GLASS_CARD)} style={style}>
      <span className="absolute top-3.5 left-3 inline-flex size-[46px] items-center justify-center rounded-[16px] bg-surface-icon text-fg-brand shadow-xs">
        <MateCategoryIcon category="MEAL" className="size-[25px]" />
      </span>
      <div className="absolute top-3.5 right-3 left-[68px]">
        <p className="m-0 text-micro leading-4 font-bold text-fg-brand">밥</p>
        <p className="m-0 text-[15px] leading-5 font-bold tracking-irum-tight text-fg-strong">오늘 저녁 학식 같이 드실 분</p>
        <p className="m-0 mt-1.5 flex items-center gap-x-2.5 text-[11.5px] leading-4 text-fg-muted">
          <span className="inline-flex items-center gap-[3px]"><MateIcon name="map" className="size-3" />생활관 1층 로비</span>
          <span className="inline-flex items-center gap-[3px]"><MateIcon name="clock" className="size-3" />오늘 18:00</span>
        </p>
      </div>
      <span className="absolute top-[100px] left-3.5 flex">
        <Avatar tone="lavender" size={22} decorative className={RING} />
        <Avatar tone="gray" size={22} decorative className={cx('-ml-[7px]', RING)} />
        <span className="-ml-[7px]" style={{ ...motion('bounce'), opacity: counted ? 1 : 0, transform: counted ? 'none' : 'scale(0.3)' }}>
          <Avatar tone="blue" size={22} decorative className="shadow-[0_0_0_2px_var(--color-primary)]" />
        </span>
      </span>
      <span className="absolute top-[108px] left-20 h-1.5 w-[86px] overflow-hidden rounded-pill bg-ink-900/8">
        <i
          className="absolute inset-0 block origin-left rounded-pill bg-linear-to-r from-(--color-blue-400) to-primary"
          style={{ ...motion('bounce'), transform: `scaleX(${counted ? 0.75 : 0.5})` }}
        />
      </span>
      <span className="absolute top-[102px] left-[174px] h-[18px] w-10 text-caption font-bold text-fg-brand">
        <span className="absolute top-0 left-0" style={swap(!counted, 'exit')}>2/4명</span>
        <span className="absolute top-0 left-0" style={swap(counted, 'bounce')}>3/4명</span>
      </span>
      <span
        className="absolute top-[92px] right-3 flex h-8 w-[74px] items-center justify-center rounded-pill bg-primary text-[12.5px] font-bold text-fg-on-brand shadow-brand"
        style={{ ...motion(pressed ? 'out' : 'bounce', pressed ? 'var(--duration-fast)' : undefined), transform: pressed ? 'scale(0.92)' : 'none' }}
      >
        참여하기
        <span
          className="absolute inset-0 flex items-center justify-center gap-[3px] rounded-pill bg-(--color-blue-50) text-(--color-blue-600)"
          style={{ ...motion('bounce'), opacity: joined ? 1 : 0, transform: joined ? 'none' : 'scale(0.8)' }}
        >
          <MateIcon name="check" className="size-3" />
          참여 중
        </span>
      </span>
    </div>
  );
}
