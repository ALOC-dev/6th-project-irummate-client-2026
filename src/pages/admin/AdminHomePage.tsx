import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import {
  formatCount,
  useMonitoringSummary,
  usePendingCertificationCount,
  usePendingReportCount,
  useScheduleReviewCount,
  type MonitoringSummary,
} from '@features/admin';
import { GlassCard, ListItem, PageHeader } from '@shared/ui';

import { ADMIN_MENU } from './adminMenu';

// 건수를 못 불러왔으면 '-', 불러오는 중이면 빈칸으로 둔다(줄은 그대로 눌러 들어갈 수 있다).
// 건수는 줄 단추 안(부제)에 두어 화면 읽기 프로그램이 "기숙사 인증 대기 3건"으로 함께 읽는다.
function countText(value: number | undefined, isError: boolean, unit: string): string {
  if (value !== undefined) return `${formatCount(value)}${unit}`;
  return isError ? '-' : '';
}

// 최종 확정 매칭 수와 오늘 메시지 수만 홈에 보인다. 나머지는 지표 화면에서 본다.
function summaryText(summary: MonitoringSummary | undefined, isError: boolean): string | undefined {
  if (summary) return `최종 확정 ${formatCount(summary.matching.finalConfirmed)}건 · 오늘 메시지 ${formatCount(summary.chat.messagesToday)}개`;
  return isError ? '-' : undefined;
}

// AD-01 관리자 홈: 처리할 일 요약과 메뉴 묶음. 줄을 누르면 해당 화면으로 간다.
export default function AdminHomePage() {
  const navigate = useNavigate();
  const pendingQuery = usePendingCertificationCount();
  const reportQuery = usePendingReportCount();
  const reviewQuery = useScheduleReviewCount();
  const summaryQuery = useMonitoringSummary();
  const summary = summaryQuery.data;

  return (
    <main className="min-h-dvh pb-[calc(1.5rem+var(--safe-area-bottom))]">
      <PageHeader title="관리자 홈" />
      <div className="flex flex-col gap-4 px-4 pt-3">
        <section aria-labelledby="admin-home-todo">
          <h2 id="admin-home-todo" className="mb-2 px-1 text-caption font-semibold text-fg-muted">
            처리할 일
          </h2>
          <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
            <ListItem
              title="기숙사 인증 대기"
              subtitle={countText(pendingQuery.data, pendingQuery.isError, '건') || undefined}
              onClick={() => void navigate(paths.admin.certifications)}
            />
            <ListItem
              title="신고 처리 대기"
              subtitle={countText(reportQuery.data, reportQuery.isError, '건') || undefined}
              onClick={() => void navigate(paths.admin.reports)}
            />
            <ListItem
              title="일정 추출 검토"
              subtitle={countText(reviewQuery.data?.count, reviewQuery.isError, reviewQuery.data?.more ? '건 이상' : '건') || undefined}
              onClick={() => void navigate({ pathname: paths.admin.dormitorySchedules, search: '?tab=reviews' })}
            />
          </GlassCard>
        </section>
        <section aria-labelledby="admin-home-metrics">
          <h2 id="admin-home-metrics" className="mb-2 px-1 text-caption font-semibold text-fg-muted">
            지표 요약
          </h2>
          <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
            <ListItem
              title="매칭·채팅 지표"
              subtitle={summaryText(summary, summaryQuery.isError)}
              onClick={() => void navigate(paths.admin.monitoring)}
            />
          </GlassCard>
        </section>
        <nav aria-label="관리자 메뉴" className="flex flex-col gap-4">
          {ADMIN_MENU.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h2 className="mb-2 px-1 text-caption font-semibold text-fg-muted">{group.title}</h2>
              <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
                {group.items.map((item) => (
                  <ListItem key={item.to} title={item.label} onClick={() => void navigate(item.to)} />
                ))}
              </GlassCard>
            </section>
          ))}
        </nav>
      </div>
    </main>
  );
}
