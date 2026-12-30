import { useState } from 'react';

import { Button, EmptyState, SkeletonList } from '@shared/ui';

import { ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS } from '../api/adminNotificationApi';
import { useAdminUserPage } from '../hooks/useAdminUsers';
import { AdminPagination } from './AdminPagination';
import { AdminUserList } from './AdminUserList';

export interface AnnouncementRecipientPickerProps {
  // 고른 사용자 ID(고른 순서). 쪽을 넘겨도 그대로 남는다.
  selectedIds: readonly string[];
  onChange(next: string[]): void;
  errorMessage?: string;
}

// AD-10 받을 사용자 고르기. AD-02 사용자 목록을 체크 모드로 다시 쓴다(검색 없음, 가입일 최신순).
// 쪽 번호는 이 화면 안에서만 쓰므로 주소에 두지 않는다. 최대 1000명(서버 제한)을 채우면 더 고를 수 없게 막는다.
export function AnnouncementRecipientPicker({ selectedIds, onChange, errorMessage }: AnnouncementRecipientPickerProps) {
  const [page, setPage] = useState(0);
  const usersQuery = useAdminUserPage(page);
  const data = usersQuery.data;
  const ids = new Set(selectedIds);
  const full = ids.size >= ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS;

  const change = (userId: string, checked: boolean) => {
    if (checked) onChange(ids.has(userId) ? [...selectedIds] : [...selectedIds, userId]);
    else onChange(selectedIds.filter((id) => id !== userId));
  };

  return (
    <section aria-label="받을 사용자" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="m-0 text-body-sm font-semibold text-fg-strong" aria-live="polite">
          {ids.size.toLocaleString('ko-KR')}명 고름
          {full ? ` · 최대 ${ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS.toLocaleString('ko-KR')}명` : ''}
        </p>
        <Button variant="ghost" size="sm" disabled={ids.size === 0} onClick={() => onChange([])}>
          모두 빼기
        </Button>
      </div>
      {errorMessage ? <p className="m-0 px-1 text-caption font-medium text-danger">{errorMessage}</p> : null}
      {usersQuery.isPending ? (
        <SkeletonList variant="row" count={6} label="사용자 목록을 불러오는 중" />
      ) : usersQuery.isError ? (
        <EmptyState
          tone="error"
          title="사용자 목록을 불러오지 못했어요"
          action={
            <Button variant="secondary" onClick={() => void usersQuery.refetch()}>
              다시 시도
            </Button>
          }
        />
      ) : usersQuery.data.users.length === 0 ? (
        <EmptyState art="search" title="가입한 사용자가 없어요" />
      ) : (
        <AdminUserList users={usersQuery.data.users} checked={{ ids, full, onChange: change }} />
      )}
      {data ? (
        <AdminPagination
          page={data.page}
          totalPages={data.totalPages}
          hasNext={data.hasNext}
          disabled={usersQuery.isFetching}
          onChange={setPage}
        />
      ) : null}
    </section>
  );
}
