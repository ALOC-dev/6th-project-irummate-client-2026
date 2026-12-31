export interface PageDotsProps {
  count: number;
  index: number;
  /** 넘기면 점이 버튼이 되어 누르면 그 장의 번호를 전달한다. */
  onSelect?: (index: number) => void;
  /** 보조 기술이 읽는 이름. 예: '서비스 소개' */
  label: string;
  className?: string;
}

/** 장 위치 점. 현재 장은 20px, 나머지는 6px(v1.6). 현재 위치를 보조 기술에도 알린다. */
export function PageDots({ count, index, onSelect, label, className }: PageDotsProps) {
  const dots = Array.from({ length: count }, (_, i) => i);
  const dot = (i: number) => [
    'block h-1.5 rounded-pill transition-[width,background-color] duration-[var(--duration-base)] ease-irum-out',
    i === index ? 'w-5 bg-primary shadow-brand' : 'w-1.5 bg-ink-300',
  ].join(' ');

  return (
    <div className={['flex items-center gap-1.5', className].filter(Boolean).join(' ')}>
      {onSelect ? (
        <div role="group" aria-label={label} className="flex items-center gap-1.5">
          {dots.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`${count}장 중 ${i + 1}번째로 이동`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => onSelect(i)}
              className="flex h-6 items-center rounded-pill focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
            >
              <span aria-hidden="true" className={dot(i)} />
            </button>
          ))}
        </div>
      ) : (
        dots.map((i) => <span key={i} aria-hidden="true" className={dot(i)} />)
      )}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {`${label} ${count}장 중 ${index + 1}번째`}
      </span>
    </div>
  );
}
