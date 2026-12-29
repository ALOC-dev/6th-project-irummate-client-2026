import { Button } from '@shared/ui';

export interface AdminPaginationProps {
  // 0부터 센 지금 쪽
  page: number;
  totalPages: number;
  hasNext: boolean;
  onChange(page: number): void;
  disabled?: boolean;
}

// 관리자 목록 아래 쪽 넘김(이전·다음). 화면에는 1부터 센 쪽 번호를 보여 준다. 한 쪽뿐이면 그리지 않는다.
export function AdminPagination({ page, totalPages, hasNext, onChange, disabled }: AdminPaginationProps) {
  if (totalPages <= 1 && page === 0) return null;
  return (
    <nav aria-label="쪽 넘김" className="flex items-center justify-between gap-3 px-4 py-3">
      <Button variant="secondary" size="sm" disabled={disabled || page <= 0} onClick={() => onChange(page - 1)}>
        이전
      </Button>
      <p className="m-0 text-body-sm font-semibold text-fg-muted" aria-live="polite">
        {page + 1} / {Math.max(totalPages, page + 1)}쪽
      </p>
      <Button variant="secondary" size="sm" disabled={disabled || !hasNext} onClick={() => onChange(page + 1)}>
        다음
      </Button>
    </nav>
  );
}
