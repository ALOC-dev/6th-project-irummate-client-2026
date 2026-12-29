import type { ReactNode } from 'react';
import { useOutlet } from 'react-router';

export interface AdminSplitLayoutProps {
  // 목록 칸(머리 막대·목록·쪽 넘김)
  list: ReactNode;
  // 넓은 화면에서 아직 상세를 고르지 않았을 때 오른쪽 칸 안내
  emptyDetail: string;
}

// 목록 + 상세 두 칸 배치(ADR 0020 결정 2). 상세는 목록 아래 중첩 라우트라 Outlet 자리에 온다.
// 넓은 화면(lg 이상): 왼쪽 목록, 오른쪽 상세. 좁은 화면(앱): 상세가 열려 있으면 상세만, 아니면 목록만.
export function AdminSplitLayout({ list, emptyDetail }: AdminSplitLayoutProps) {
  const detail = useOutlet();

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <section aria-label="목록" className={['min-w-0 lg:border-r lg:border-border-subtle', detail ? 'hidden lg:block' : ''].join(' ')}>
        {list}
      </section>
      {detail ? (
        <section aria-label="상세" className="min-w-0">
          {detail}
        </section>
      ) : (
        <p className="m-0 hidden items-center justify-center p-8 text-body-sm text-fg-muted lg:flex">{emptyDetail}</p>
      )}
    </div>
  );
}
