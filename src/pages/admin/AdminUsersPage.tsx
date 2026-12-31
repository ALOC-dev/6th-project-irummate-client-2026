import { useLocation, useMatch, useNavigate, useSearchParams } from 'react-router';

import { paths, routePatterns } from '@app/router/paths';
import { AdminPagination, AdminUserList, useAdminUserPage } from '@features/admin';
import { useGoBack } from '@shared/lib';
import { Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList } from '@shared/ui';

import { pageFromSearch, searchWithPage } from './adminPageParam';
import { AdminSplitLayout } from './AdminSplitLayout';

// AD-02 가입 사용자 목록. 가입일 최신순, 검색·필터 없음(서버에 없음). 쪽 번호는 ?page=(1부터).
// 줄을 누르면 AD-03 상세가 넓은 화면은 오른쪽 칸에, 좁은 화면은 전체 화면에 열린다(쪽 번호 쿼리는 유지).
export default function AdminUsersPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const goBack = useGoBack(paths.admin.home);
  const page = pageFromSearch(searchParams);
  const usersQuery = useAdminUserPage(page);
  const selectedUserId = useMatch(routePatterns.adminUser)?.params.userId;
  const data = usersQuery.data;

  const openUser = (userId: string) => {
    // 넓은 화면에서 다른 사용자로 바꿀 때는 기록을 쌓지 않는다(뒤로가기 한 번에 목록으로).
    void navigate({ pathname: paths.admin.user(userId), search: location.search }, { replace: Boolean(selectedUserId) });
  };

  const list = (
    <>
      <PageHeader
        title="가입 사용자"
        subtitle={data ? `${data.totalElements}명` : undefined}
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
      />
      <div className="px-4 pt-3 pb-[calc(1.5rem+var(--safe-area-bottom))]">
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
          <AdminUserList users={usersQuery.data.users} selectedUserId={selectedUserId} onSelect={openUser} />
        )}
        {data ? (
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            hasNext={data.hasNext}
            disabled={usersQuery.isFetching}
            onChange={(next) => void navigate({ pathname: paths.admin.users, search: searchWithPage(searchParams, next) })}
          />
        ) : null}
      </div>
    </>
  );

  return <AdminSplitLayout list={list} emptyDetail="사용자를 고르면 여기에 정보가 보여요" />;
}
