import { useEffect, useState } from 'react';

const CELLS = 10;
const GAP_PX = 3;

// 점수 끝이 놓이는 자리. 칸 사이 틈은 점수에 넣지 않아 88점이면 아홉째 칸이 80%만 찬다.
function fillEnd(percent: number): string {
  const gaps = Math.min(CELLS - 1, Math.floor(percent / CELLS)) * GAP_PX;
  return `calc((100% - ${(CELLS - 1) * GAP_PX}px) * ${percent / 100} + ${gaps}px)`;
}

// 생활 궁합 막대. 10점짜리 칸 열 개가 점수(0~100)만큼 왼쪽부터 차오른다. 빈 칸은 그리지 않는다.
export function ScoreBar({ value, label }: { value: number; label: string }) {
  const percent = Math.max(0, Math.min(100, value));
  // 처음 그릴 때도 0에서 차오르도록 한 박자 늦게 채운다(CountUp과 같은 900ms).
  const [filled, setFilled] = useState(0);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setFilled(percent));
    return () => window.cancelAnimationFrame(frame);
  }, [percent]);

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="[filter:drop-shadow(0_2px_4px_var(--color-primary-soft-hover))]"
    >
      <div
        className="flex h-[26px] transition-[clip-path] duration-[900ms] ease-irum-out motion-reduce:transition-none"
        style={{ gap: GAP_PX, clipPath: `inset(0 calc(100% - ${fillEnd(filled)}) 0 0 round 13px 5px 5px 13px)` }}
      >
        {Array.from({ length: CELLS }, (_, index) => (
          <span
            key={index}
            className="flex-1 rounded-[5px] bg-[linear-gradient(90deg,var(--color-sky-400),var(--color-blue-500)_75%,var(--color-blue-600))] first:rounded-l-[13px] last:rounded-r-[13px]"
            style={{ backgroundSize: `${CELLS * 100}% 100%`, backgroundPosition: `${(index / (CELLS - 1)) * 100}% 0` }}
          />
        ))}
      </div>
    </div>
  );
}
