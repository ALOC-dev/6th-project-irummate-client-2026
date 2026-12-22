import { useEffect, useState } from 'react';

export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface TimelineLoop {
  hold: number;
  gap: number;
}

/**
 * active가 켜지면 0단계부터 delays[i]만큼 머문 뒤 다음 단계로 넘어간다. 꺼지면 -1.
 * 움직임 줄이기 설정이면 바로 마지막 단계(delays.length)로 간다.
 */
export function useTimeline(active: boolean, delays: readonly number[], loop?: TimelineLoop): number {
  const [step, setStep] = useState(-1);

  useEffect(() => {
    if (!active) {
      setStep(-1);
      return undefined;
    }
    if (prefersReducedMotion()) {
      setStep(delays.length);
      return undefined;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const run = () => {
      let at = 0;
      for (let i = 0; i <= delays.length; i += 1) {
        const stepIndex = i;
        timers.push(setTimeout(() => setStep(stepIndex), at));
        at += delays[i] ?? 0;
      }
      if (loop) {
        timers.push(setTimeout(() => setStep(-1), at + loop.hold));
        timers.push(setTimeout(run, at + loop.hold + loop.gap));
      }
    };
    timers.push(setTimeout(run, 80));
    return () => timers.forEach(clearTimeout);
  }, [active, delays, loop]);

  return step;
}

export interface LoopTimeline {
  step: number;
  /** 되풀이할 때마다 1씩 늘어난다. 장면을 처음 모습으로 되돌리는 key로 쓴다. */
  cycle: number;
}

/**
 * active인 동안 times[i]ms에 i단계가 되고, loopMs마다 처음부터 되풀이한다. 꺼지면 -1.
 * 움직임 줄이기 설정이면 still 단계에 멈춘다.
 */
export function useLoopTimeline(active: boolean, times: readonly number[], loopMs: number, still: number): LoopTimeline {
  const [state, setState] = useState<LoopTimeline>({ step: -1, cycle: 0 });

  useEffect(() => {
    if (!active) {
      setState((s) => (s.step === -1 ? s : { step: -1, cycle: s.cycle + 1 }));
      return undefined;
    }
    if (prefersReducedMotion()) {
      setState((s) => ({ ...s, step: still }));
      return undefined;
    }
    let timers: ReturnType<typeof setTimeout>[] = [];
    const run = () => {
      timers = times.map((at, i) => setTimeout(() => setState((s) => ({ ...s, step: i })), at));
      timers.push(setTimeout(() => {
        setState((s) => ({ step: -1, cycle: s.cycle + 1 }));
        run();
      }, loopMs));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [active, times, loopMs, still]);

  return state;
}
