import type { CSSProperties } from 'react';

import { Avatar } from '@shared/ui';

import { cx, motion } from './parts';

export const GLASS_CARD = 'bg-surface-card shadow-glass ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]';
const GAUGE = 'absolute inset-x-3 bottom-3 h-14 rounded-[16px] bg-linear-to-br from-(--color-blue-450) to-(--color-blue-600)';

interface MatchCardProps {
  x: number;
  z: number;
  /** 카드의 기울기·움직임 */
  style: CSSProperties;
  main?: boolean;
  revealed?: boolean;
  percent?: number;
  barStyle?: CSSProperties;
}

/** 오늘의 추천 카드. 처음에는 흐리게 가려 두고, revealed면 이름과 생활 궁합을 보여 준다. */
export function MatchCard({ x, z, style, main = false, revealed = false, percent = 0, barStyle }: MatchCardProps) {
  const fade = (on: boolean): CSSProperties => ({ ...motion('out', 'var(--duration-slow)', 50), opacity: on ? 1 : 0 });

  return (
    <div className="absolute top-[58px]" style={{ left: x, zIndex: z }}>
      <div className={cx('relative h-[196px] w-[150px] overflow-hidden rounded-[24px]', GLASS_CARD)} style={style}>
        <div className="absolute inset-0" style={fade(!revealed)}>
          <span className="absolute top-[18px] left-1/2 -ml-[29px] size-[58px] rounded-pill bg-(--color-blue-100) blur-[7px]" />
          <span className="absolute inset-x-[34px] top-[88px] h-3 rounded-pill bg-ink-900/12 blur-[3px]" />
          <span className="absolute inset-x-[46px] top-[108px] h-[9px] rounded-pill bg-ink-900/8 blur-[3px]" />
          <span className={cx(GAUGE, 'opacity-55 blur-[8px]')} />
          {main ? <span className="absolute inset-x-0 top-[128px] text-center text-[13px] font-bold text-fg-brand">눌러서 확인하기</span> : null}
        </div>
        {main ? (
          <div className="absolute inset-0" style={fade(revealed)}>
            <Avatar tone="blue" size={58} decorative className="absolute top-[18px] left-1/2 -ml-[29px]" />
            <div className="absolute inset-x-0 top-[84px] text-center">
              <p className="m-0 text-[16px] leading-[18px] font-bold text-fg-strong">지아</p>
              <p className="m-0 mt-0.5 text-micro text-fg-muted">
                경영학부 <b className="text-fg-brand">25학번</b>
              </p>
            </div>
            <div className={cx(GAUGE, 'text-fg-on-brand shadow-brand')}>
              <span className="absolute top-2.5 left-3 text-[11.5px] font-semibold opacity-90">생활 궁합</span>
              <span className="absolute top-1.5 right-3 text-[19px] font-extrabold tabular-nums">{percent}%</span>
              <span className="absolute inset-x-3 bottom-[11px] h-[5px] overflow-hidden rounded-pill bg-fg-on-brand/30">
                <i className="absolute inset-0 block origin-left rounded-pill bg-fg-on-brand" style={barStyle} />
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
