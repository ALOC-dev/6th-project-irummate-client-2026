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
