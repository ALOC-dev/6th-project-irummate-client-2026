import { useEffect, useState } from 'react';

import { prefersReducedMotion } from './useTimeline';

/** target이 0이 아니게 되면 0부터 target까지 duration 동안 센다. 0이면 바로 0. */
export function useCountUp(target: number, duration: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (target === 0) {
      setValue(0);
      return undefined;
    }
    if (prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function') {
      setValue(target);
      return undefined;
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}
