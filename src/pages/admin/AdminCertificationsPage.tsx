import { useLocation, useMatch, useNavigate, useSearchParams } from 'react-router';

import { paths, routePatterns } from '@app/router/paths';
import {
  ADMIN_CERTIFICATION_STATUS_LABELS,
  ADMIN_CERTIFICATION_TABS,
  AdminCertificationList,
  AdminPagination,
  certificationTabFrom,
  useAdminCertificationPage,
  type AdminCertificationTab,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { Button, EmptyState, FilterChip, Icon, IconButton, PageHeader, SkeletonList } from '@shared/ui';

import { pageFromSearch, searchWithPage } from './adminPageParam';
import { AdminSplitLayout } from './AdminSplitLayout';

const EMPTY_TITLES: Record<AdminCertificationTab, string> = {
  PENDING: '심사할 요청이 없어요',
  APPROVED: '승인한 요청이 없어요',
  REJECTED: '반려한 요청이 없어요',
  EXPIRED: '만료된 인증이 없어요',
};

// AD-04 기숙사 인증 목록. 상태 탭은 ?status=(기본 심사 대기), 쪽 번호는 ?page=(1부터). 최근 요청순.
// 줄을 누르면 상세가 넓은 화면은 오른쪽 칸에, 좁은 화면은 전체 화면에 열린다(탭·쪽 쿼리는 유지).
export default function AdminCertificationsPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const goBack = useGoBack(paths.admin.home);
  const tab = certificationTabFrom(searchParams.get('status'));
  const page = pageFromSearch(searchParams);
  const listQuery = useAdminCertificationPage(tab, page);
  const selectedId = useMatch(routePatterns.adminCertification)?.params.certificationId;
  const data = listQuery.data;

  const openCertification = (certificationId: string) => {
    // 넓은 화면에서 다른 요청으로 바꿀 때는 기록을 쌓지 않는다(뒤로가기 한 번에 목록으로).
    void navigate(
      { pathname: paths.admin.certification(certificationId), search: location.search },
      { replace: Boolean(selectedId) },
    );
  };

  // 탭을 바꾸면 첫 쪽으로 가고 열린 상세는 닫는다.
  const changeTab = (next: AdminCertificationTab) => {
    const search = next === 'PENDING' ? '' : `?${new URLSearchParams({ status: next }).toString()}`;
    void navigate({ pathname: paths.admin.certifications, search });
  };

  const list = (
    <>
      <PageHeader
        title="기숙사 인증"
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
        <div role="group" aria-label="인증 상태" className="mb-3 flex gap-2 overflow-x-auto">
          {ADMIN_CERTIFICATION_TABS.map((item) => (
            <FilterChip key={item} selected={item === tab} onClick={() => changeTab(item)}>
              {ADMIN_CERTIFICATION_STATUS_LABELS[item]}
            </FilterChip>
          ))}
        </div>
        {listQuery.isPending ? (
          <SkeletonList variant="row" count={6} label="인증 요청을 불러오는 중" />
        ) : listQuery.isError ? (
          <EmptyState
            tone="error"
            title="인증 요청을 불러오지 못했어요"
            action={
              <Button variant="secondary" onClick={() => void listQuery.refetch()}>
                다시 시도
              </Button>
            }
          />
        ) : listQuery.data.certifications.length === 0 ? (
          <EmptyState art="search" title={EMPTY_TITLES[tab]} />
        ) : (
          <AdminCertificationList
            certifications={listQuery.data.certifications}
            selectedCertificationId={selectedId}
            onSelect={openCertification}
          />
        )}
        {data ? (
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            hasNext={data.hasNext}
            disabled={listQuery.isFetching}
            onChange={(next) =>
              void navigate({ pathname: paths.admin.certifications, search: searchWithPage(searchParams, next) })
            }
          />
        ) : null}
      </div>
    </>
  );

  return <AdminSplitLayout list={list} emptyDetail="요청을 고르면 여기에 사진과 정보가 보여요" />;
}
