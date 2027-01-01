import { Icon } from '@shared/ui';

// 상세 정보 없이 확정 관계만 남은 상대의 사진 자리. 기본 아바타를 상대가 고른 것처럼 보이지 않게 확정 표시를 둔다.
export function ConfirmedMark({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex items-center justify-center rounded-pill bg-primary-soft text-primary ${className}`}>
      <Icon name="check-circle" className="size-1/2" />
    </span>
  );
}
