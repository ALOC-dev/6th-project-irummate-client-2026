// 생활 궁합 막대(v1.6 ProgressBar). 점수(0~100)만큼 채운다. 파란 바탕 위(onBrand)와 흰 바탕 위 두 가지.
export function ScoreBar({ value, label, onBrand = false }: { value: number; label: string; onBrand?: boolean }) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={['h-1.5 overflow-hidden rounded-pill', onBrand ? 'bg-fg-on-brand/25' : 'bg-primary-soft'].join(' ')}
    >
      <div
        className={[
          'h-full rounded-pill transition-[width] duration-700 ease-irum-out motion-reduce:transition-none',
          onBrand ? 'bg-sun-400' : 'bg-primary',
        ].join(' ')}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
