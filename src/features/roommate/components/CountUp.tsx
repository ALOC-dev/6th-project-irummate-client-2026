import { useEffect, useState } from 'react';

const DURATION_MS = 900;

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 숫자가 0에서 value까지 올라간다(v1.6 생활 궁합). active가 켜질 때 한 번 움직인다.
// 동작 줄이기 설정이거나 애니메이션을 쓸 수 없으면 바로 최종값을 보인다. 스크린리더는 최종값만 읽는다.
export function CountUp({ value, active, suffix = '' }: { value: number; active: boolean; suffix?: string }) {
  const [shown, setShown] = useState(() => (active && !prefersReducedMotion() ? 0 : value));

  useEffect(() => {
    if (!active || prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function') {
      setShown(value);
      return undefined;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      // 끝으로 갈수록 느려지게(ease-out)
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [active, value]);

  return (
    <>
      <span aria-hidden="true" className="tabular-nums">
        {shown}
        {suffix}
      </span>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
    </>
  );
}
