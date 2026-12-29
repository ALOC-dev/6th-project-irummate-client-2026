import { GlassCard, ListItem } from '@shared/ui';

import type { AdminReport } from '../api/adminReportApi';
import { reportPersonLabel, reportSourceLabel } from '../model/adminReportDisplay';
import { formatAdminDate } from '../model/adminUserDisplay';

export interface AdminReportListProps {
  reports: readonly AdminReport[];
  // 넓은 화면에서 오른쪽 패널에 열린 신고
  selectedReportId?: string;
  onSelect(reportId: string): void;
}

// AD-06 신고 목록. 신고 대상·신고한 곳·신고일·신고자를 보여 준다. 상태는 탭으로 나뉘어 있어 줄마다 적지 않는다.
// 사용자가 입력한 값(닉네임)은 글자로만 그린다(AGENTS.md XSS 규칙). 신고 사유는 길어서 상세에서만 보여 준다.
export function AdminReportList({ reports, selectedReportId, onSelect }: AdminReportListProps) {
  return (
    <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
      {reports.map((report) => (
        <ListItem
          key={report.reportId}
          className={report.reportId === selectedReportId ? 'rounded-xl bg-primary-soft' : undefined}
          title={reportPersonLabel(report.reportedNickname, report.reportedWithdrawn)}
          subtitle={`${reportSourceLabel(report.sourceType)} · ${formatAdminDate(report.createdAt)} · 신고자 ${reportPersonLabel(report.reporterNickname, report.reporterWithdrawn)}`}
          onClick={() => onSelect(report.reportId)}
        />
      ))}
    </GlassCard>
  );
}
