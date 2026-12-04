export interface SkeletonProps {
  className?: string;
}

const SHIMMER =
  'block rounded-pill opacity-70 bg-[linear-gradient(90deg,var(--color-ink-200)_25%,var(--color-ink-50)_50%,var(--color-ink-200)_75%)] bg-size-[200%_100%] animate-irum-shimmer motion-reduce:animate-none';

/** 글자가 나올 자리를 채우는 둥근 막대. 빛이 왼쪽에서 오른쪽으로 계속 지나간다. 크기는 className으로 준다. */
export function Skeleton({ className }: SkeletonProps) {
  return <span aria-hidden="true" className={[SHIMMER, className ?? 'h-3.5 w-full'].join(' ')} />;
}

export type SkeletonListVariant = 'row' | 'card' | 'text';

export interface SkeletonListProps {
  variant?: SkeletonListVariant;
  count?: number;
  label?: string;
  className?: string;
}

const WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-2/3'];

function Row({ index, card }: { index: number; card: boolean }) {
  return (
    <div className={['flex items-center gap-3.5', card ? 'rounded-card bg-surface-card px-4 py-4 shadow-xs ring-1 ring-inset ring-glass-edge' : 'py-3'].join(' ')}>
      <Skeleton className="size-11 shrink-0 rounded-pill" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className={`h-4 ${WIDTHS[index % WIDTHS.length] ?? 'w-1/2'}`} />
        <Skeleton className="h-3 w-4/5" />
        {card ? <Skeleton className="mt-1 h-1.5 w-full" /> : null}
      </div>
    </div>
  );
}

/** 불러오는 동안 보일 목록 모양. row: 아이콘+두 줄, card: 카드 모양, text: 글자 줄만. */
export function SkeletonList({ variant = 'row', count = 4, label = '불러오는 중', className }: SkeletonListProps) {
  const items = Array.from({ length: count }, (_, index) => index);
  return (
    <div role="status" className={['flex flex-col', variant === 'card' ? 'gap-3' : variant === 'text' ? 'gap-3.5 py-3' : '', className].filter(Boolean).join(' ')}>
      <span className="sr-only">{label}</span>
      {items.map((index) =>
        variant === 'text' ? (
          <div key={index} className="flex items-center justify-between gap-6">
            <Skeleton className={`h-4 ${WIDTHS[index % WIDTHS.length] ?? 'w-1/2'}`} />
            <Skeleton className="h-3 w-10" />
          </div>
        ) : (
          <Row key={index} index={index} card={variant === 'card'} />
        ),
      )}
    </div>
  );
}
