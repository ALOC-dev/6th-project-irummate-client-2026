import { paths } from '@app/router/paths';
import {
  MonitoringMetricGrid,
  MonitoringUserTable,
  chatMetrics,
  formatAdminDateTime,
  matchingMetrics,
  useMonitoringSummary,
  useMonitoringUsers,
} from '@features/admin';
import { useGoBack } from '@shared/lib';
import { Button, EmptyState, Icon, IconButton, PageHeader, SkeletonList } from '@shared/ui';

// AD-05 지표 모니터링. 매칭·채팅 요약 카드(누적, 기간 선택 없음)와 사용자별 수치 표.
// 서버가 부를 때마다 새로 세므로 "새로 고침"으로 다시 받는다. 갱신 시각은 서버가 센 시각이다.
export default function AdminMonitoringPage() {
  const goBack = useGoBack(paths.admin.home);
  const summaryQuery = useMonitoringSummary();
  const usersQuery = useMonitoringUsers();
  const refreshing = summaryQuery.isFetching || usersQuery.isFetching;

  const refresh = () => {
    void summaryQuery.refetch();
    void usersQuery.refetch();
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title="지표"
        subtitle={summaryQuery.data ? `${formatAdminDateTime(summaryQuery.data.updatedAt)} 기준` : undefined}
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
        actions={
          <Button variant="secondary" size="sm" loading={refreshing} loadingLabel="새로 고치는 중" onClick={refresh}>
            새로 고침
          </Button>
        }
      />
      <div className="flex flex-col gap-6 px-4 pt-3">
        {summaryQuery.isPending ? (
          <SkeletonList variant="card" count={2} label="지표를 불러오는 중" />
        ) : summaryQuery.isError ? (
          <EmptyState
            tone="error"
            title="지표를 불러오지 못했어요"
            action={<Button variant="secondary" onClick={() => void summaryQuery.refetch()}>다시 시도</Button>}
          />
        ) : (
          <>
            <MonitoringMetricGrid title="매칭" metrics={matchingMetrics(summaryQuery.data)} />
            <MonitoringMetricGrid title="채팅" metrics={chatMetrics(summaryQuery.data)} />
          </>
        )}
        <section aria-labelledby="monitoring-users">
          <h2 id="monitoring-users" className="mb-2 px-1 text-body-sm font-bold text-fg-strong">
            사용자별 수치
          </h2>
          {usersQuery.isPending ? (
            <SkeletonList variant="row" count={4} label="사용자별 수치를 불러오는 중" />
          ) : usersQuery.isError ? (
            <EmptyState
              tone="error"
              title="사용자별 수치를 불러오지 못했어요"
              action={<Button variant="secondary" onClick={() => void usersQuery.refetch()}>다시 시도</Button>}
            />
          ) : usersQuery.data.length === 0 ? (
            <EmptyState art="search" title="이용 중인 사용자가 없어요" />
          ) : (
            <MonitoringUserTable users={usersQuery.data} />
          )}
        </section>
      </div>
    </main>
  );
}
