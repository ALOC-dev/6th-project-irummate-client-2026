import type { CSSProperties } from 'react';

import { Avatar, Icon } from '@shared/ui';

import { GLASS_CARD, MatchCard } from './MatchCard';
import { MatchHeart } from './MatchHeart';
import { cx, motion } from './parts';
import { TapIndicator } from './TapIndicator';
import { useCountUp } from './useCountUp';
import { useLoopTimeline } from './useTimeline';

const STEP = {
  chip: 0, cards: 1, dotIn: 2, press: 3, tap: 4, release: 5, gauge: 6, dotOut: 7, exit: 8,
  pair: 9, likeA: 10, fillHalf: 11, likeB: 12, fillFull: 13, bump: 14, settle: 15, result: 16, fade: 17,
} as const;
const TIMES = [100, 250, 1200, 1630, 1700, 1930, 2000, 2150, 3700, 3950, 4550, 4600, 5350, 5400, 6400, 6560, 6600, 8850] as const;
const LOOP_MS = 9200;
const PERCENT = 88;
const TAP = { enter: STEP.dotIn, press: STEP.press, tap: STEP.tap, release: STEP.release, leave: STEP.dotOut };

export function MatchScene({ active }: { active: boolean }) {
  const { step, cycle } = useLoopTimeline(active, TIMES, LOOP_MS, STEP.result);
  return <MatchStage key={cycle} step={step} />;
}

function MatchStage({ step }: { step: number }) {
  const at = (name: keyof typeof STEP) => step >= STEP[name];
  const gauge = useCountUp(at('gauge') ? PERCENT : 0, 1000);
  const result = useCountUp(at('result') ? PERCENT : 0, 900);
  const gone = at('exit');

  const side = (sign: -1 | 1): CSSProperties => {
    if (gone) return { ...motion('exit', 'var(--duration-slow)'), opacity: 0, transform: `translate(${sign * 40}px, 10px) rotate(${sign * 14}deg)` };
    if (at('cards')) return { ...motion('glide', undefined, sign > 0 ? 70 : 0), opacity: 1, transform: `rotate(${sign * 9}deg)` };
    return { opacity: 0, transform: `translate(${-sign * 30}px, 20px)` };
  };
  const main: CSSProperties = gone
    ? { ...motion('exit', 'var(--duration-slow)', 100), opacity: 0, transform: 'scale(0.86)' }
    : at('tap') && !at('release')
      ? { ...motion('out', 'var(--duration-base)', 50), opacity: 1, transform: 'scale(1.06)' }
      : { ...motion('bounce', undefined, at('release') ? 0 : 150), opacity: at('cards') ? 1 : 0, transform: at('cards') ? 'scale(1)' : 'translateY(24px) scale(0.9)' };
  const heartScale = !at('pair') ? 0.75 : at('bump') && !at('settle') ? 1.12 : 1;
  const level = at('fillFull') ? 38 : at('fillHalf') ? 70 : 98;

  return (
    <div
      className="relative h-[340px] w-[320px] shrink-0 text-left"
      style={{ ...motion('exit', 'var(--duration-slow)'), opacity: at('fade') ? 0 : 1 }}
    >
      <span className="absolute top-20 left-10 h-[190px] w-60 rounded-pill bg-primary/22 blur-[34px]" />
      <span className="absolute top-10 left-[150px] h-[110px] w-30 rounded-pill bg-(--color-blue-400)/18 blur-[34px]" />
      <div className="absolute top-3.5 left-1/2 -translate-x-1/2">
        <span
          className="flex h-7 items-center rounded-pill bg-(--color-white) px-3 text-[12.5px] font-bold whitespace-nowrap text-fg-strong shadow-glass"
          style={{
            ...motion(gone ? 'exit' : 'bounce', gone ? 'var(--duration-exit)' : undefined),
            opacity: at('chip') && !gone ? 1 : 0,
            transform: gone ? 'translateY(-6px)' : at('chip') ? 'none' : 'translateY(-8px) scale(0.9)',
          }}
        >
          오늘의 추천 3명 도착
        </span>
      </div>
      <MatchCard x={14} z={1} style={side(-1)} />
      <MatchCard x={156} z={1} style={side(1)} />
      <MatchCard
        x={85}
        z={2}
        main
        revealed={at('tap')}
        percent={gauge}
        style={main}
        barStyle={{ ...motion('glide', '1000ms'), transform: `scaleX(${at('gauge') ? PERCENT / 100 : 0})` }}
      />
      <div className="absolute inset-0" style={{ ...motion('out', 'var(--duration-slow)'), opacity: at('pair') ? 1 : 0 }}>
        <MatchPerson left={22} sign={-1} shown={at('pair')} liked={at('likeA')} />
        <MatchPerson left={242} sign={1} shown={at('pair')} liked={at('likeB')} />
        <div
          className="absolute top-[78px] left-[94px] h-[121px] w-[132px]"
          style={{
            ...motion(heartScale > 1 ? 'out' : 'bounce', heartScale > 1 ? 'var(--duration-fast)' : undefined, at('pair') && !at('likeA') ? 150 : 0),
            opacity: at('pair') ? 1 : 0,
            transform: `scale(${heartScale})`,
          }}
        >
          <MatchHeart
            levelStyle={{
              ...motion(at('fillFull') ? 'glide' : 'out', at('fillFull') ? '1000ms' : '800ms'),
              transform: `translateY(${level}px)`,
            }}
          />
        </div>
        <div
          className={cx('absolute top-[272px] left-[46px] flex h-[42px] w-[228px] items-center justify-center gap-[7px] rounded-pill text-[13.5px] font-bold', GLASS_CARD)}
          style={{ ...motion('bounce'), opacity: at('result') ? 1 : 0, transform: at('result') ? 'none' : 'translateY(12px) scale(0.9)' }}
        >
          매칭되었어요
          <span className="font-semibold text-fg-muted">생활 궁합</span>
          <b className="text-fg-brand tabular-nums">{result}%</b>
        </div>
      </div>
      <TapIndicator x={160} y={156} step={step} at={TAP} />
    </div>
  );
}

function MatchPerson({ left, sign, shown, liked }: { left: number; sign: -1 | 1; shown: boolean; liked: boolean }) {
  return (
    <div className="absolute top-32" style={{ left }}>
      <span className="block" style={{ ...motion('glide'), opacity: shown ? 1 : 0, transform: shown ? 'none' : `translateX(${sign * 24}px)` }}>
        <Avatar tone={sign < 0 ? 'lavender' : 'blue'} size={56} decorative className="shadow-[0_0_0_2px_var(--color-white)]" />
      </span>
      <div className="absolute -top-[30px] left-1/2 -translate-x-1/2">
        <span
          className="flex h-6 items-center gap-1 rounded-pill bg-primary px-[9px] text-[11.5px] font-bold whitespace-nowrap text-fg-on-brand shadow-brand"
          style={{ ...motion('bounce'), opacity: liked ? 1 : 0, transform: liked ? 'none' : 'scale(0.5)' }}
        >
          <Icon name="heart" className="size-3" />
          좋아요
        </span>
      </div>
    </div>
  );
}
