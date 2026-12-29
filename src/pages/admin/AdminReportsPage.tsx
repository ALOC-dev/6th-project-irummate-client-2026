import { useLocation, useMatch, useNavigate, useSearchParams } from 'react-router';

import { paths, routePatterns } from '@app/router/paths';
import {
  ADMIN_REPORT_STATUS_LABELS,
  ADMIN_REPORT_TABS,
  AdminPagination,
  AdminReportList,
  reportTabFrom,
  useAdminReportPage,
  type AdminReportStatus,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { Button, EmptyState, FilterChip, Icon, IconButton, PageHeader, SkeletonList } from '@shared/ui';

import { pageFromSearch, searchWithPage } from './adminPageParam';
import { AdminSplitLayout } from './AdminSplitLayout';

const EMPTY_TITLES: Record<AdminReportStatus, string> = {
  PENDING: '처리할 신고가 없어요',
  REVIEWED: '검토 완료한 신고가 없어요',
  ACTION_TAKEN: '조치 완료한 신고가 없어요',
  DISMISSED: '기각한 신고가 없어요',
};

// AD-06 신고 목록. 상태 탭은 ?status=(기본 처리 대기), 쪽 번호는 ?page=(1부터). 최근 신고순.
// 줄을 누르면 상세가 넓은 화면은 오른쪽 칸에, 좁은 화면은 전체 화면에 열린다(탭·쪽 쿼리는 유지).
export default function AdminReportsPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const goBack = useGoBack(paths.admin.home);
  const tab = reportTabFrom(searchParams.get('status'));
  const page = pageFromSearch(searchParams);
  const listQuery = useAdminReportPage(tab, page);
  const selectedId = useMatch(routePatterns.adminReport)?.params.reportId;
  const data = listQuery.data;

  const openReport = (reportId: string) => {
    // 넓은 화면에서 다른 신고로 바꿀 때는 기록을 쌓지 않는다(뒤로가기 한 번에 목록으로).
    void navigate({ pathname: paths.admin.report(reportId), search: location.search }, { replace: Boolean(selectedId) });
  };

  // 탭을 바꾸면 첫 쪽으로 가고 열린 상세는 닫는다.
  const changeTab = (next: AdminReportStatus) => {
    const search = next === 'PENDING' ? '' : `?${new URLSearchParams({ status: next }).toString()}`;
    void navigate({ pathname: paths.admin.reports, search });
  };

  const list = (
    <>
      <PageHeader
        title="신고"
        subtitle={data ? `${data.totalElements}건` : undefined}
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
      />
      <div className="px-4 pt-3 pb-[calc(1.5rem+var(--safe-area-bottom))]">
        <div role="group" aria-label="신고 상태" className="mb-3 flex gap-2 overflow-x-auto">
          {ADMIN_REPORT_TABS.map((item) => (
            <FilterChip key={item} selected={item === tab} onClick={() => changeTab(item)}>
              {ADMIN_REPORT_STATUS_LABELS[item]}
            </FilterChip>
          ))}
        </div>
        {listQuery.isPending ? (
          <SkeletonList variant="row" count={6} label="신고를 불러오는 중" />
        ) : listQuery.isError ? (
          <EmptyState
            tone="error"
            title="신고를 불러오지 못했어요"
            action={
              <Button variant="secondary" onClick={() => void listQuery.refetch()}>
                다시 시도
              </Button>
            }
          />
        ) : listQuery.data.reports.length === 0 ? (
          <EmptyState art="search" title={EMPTY_TITLES[tab]} />
        ) : (
          <AdminReportList reports={listQuery.data.reports} selectedReportId={selectedId} onSelect={openReport} />
        )}
        {data ? (
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            hasNext={data.hasNext}
            disabled={listQuery.isFetching}
            onChange={(next) => void navigate({ pathname: paths.admin.reports, search: searchWithPage(searchParams, next) })}
          />
        ) : null}
      </div>
    </>
  );

  return <AdminSplitLayout list={list} emptyDetail="신고를 고르면 여기에 내용이 보여요" />;
}
