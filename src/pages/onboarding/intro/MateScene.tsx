import { MateIcon } from '@features/mate-post';

import { MateDeviceMock } from './MateDeviceMock';
import { MatePostMock } from './MatePostMock';
import { motion } from './parts';
import { TapIndicator } from './TapIndicator';
import { useLoopTimeline } from './useTimeline';

const STEP = { device: 0, card: 1, dotIn: 2, press: 3, tap: 4, joined: 5, count: 6, dotOut: 7, toast: 8, fade: 9 } as const;
const TIMES = [100, 350, 1200, 1630, 1700, 1800, 1900, 2150, 2400, 6250] as const;
const LOOP_MS = 6600;
const TAP = { enter: STEP.dotIn, press: STEP.press, tap: STEP.tap, release: STEP.joined, leave: STEP.dotOut };

export function MateScene({ active }: { active: boolean }) {
  const { step, cycle } = useLoopTimeline(active, TIMES, LOOP_MS, STEP.toast);
  return <MateStage key={cycle} step={step} />;
}

function MateStage({ step }: { step: number }) {
  const at = (name: keyof typeof STEP) => step >= STEP[name];

  return (
    <div
      className="relative h-[340px] w-[320px] shrink-0 text-left"
      style={{ ...motion('exit', 'var(--duration-slow)'), opacity: at('fade') ? 0 : 1 }}
    >
      <span className="absolute top-[150px] left-5 h-[140px] w-[150px] rounded-pill bg-primary/22 blur-[34px]" />
      <span className="absolute top-10 left-[170px] h-[120px] w-[130px] rounded-pill bg-(--color-blue-450)/16 blur-[34px]" />
      <div
        className="absolute top-2 left-[29px] h-[300px] w-[263px]"
        style={{ ...motion('glide'), opacity: at('device') ? 1 : 0, transform: at('device') ? 'none' : 'translateY(18px)' }}
      >
        <MateDeviceMock />
      </div>
      <MatePostMock
        pressed={at('press') && !at('joined')}
        joined={at('joined')}
        counted={at('count')}
        style={{ ...motion('bounce'), opacity: at('card') ? 1 : 0, transform: at('card') ? 'none' : 'translateY(24px) scale(0.94)' }}
      />
      <div
        className="absolute top-[300px] left-[34px] flex h-[38px] w-[252px] items-center justify-center gap-1.5 rounded-pill bg-glass-dark text-[12.5px] font-semibold text-fg-on-brand shadow-lg [backdrop-filter:var(--glass-filter)]"
        style={{ ...motion('glide'), opacity: at('toast') ? 1 : 0, transform: at('toast') ? 'none' : 'translateY(14px) scale(0.96)' }}
      >
        <MateIcon name="chat" className="size-[15px] text-(--color-blue-300)" />
        참여했어요! 단체 채팅방이 열렸어요
      </div>
      <TapIndicator x={263} y={258} step={step} at={TAP} />
    </div>
  );
}
