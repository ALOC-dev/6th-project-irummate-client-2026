import { GlassCard } from '@shared/ui';

import type { AdminReport } from '../api/adminReportApi';
import { ADMIN_REPORT_STATUS_LABELS, reportPersonLabel, reportSourceLabel } from '../model/adminReportDisplay';
import { formatAdminDate } from '../model/adminUserDisplay';

export interface AdminReportDetailCardProps {
  report: AdminReport;
}

// AD-06 신고 상세 정보. 신고 사유는 신고자가 쓴 글이라 줄바꿈만 살려 글자로 보여 준다(AGENTS.md XSS 규칙).
export function AdminReportDetailCard({ report }: AdminReportDetailCardProps) {
  const rows: Array<[string, string]> = [
    ['신고 대상', reportPersonLabel(report.reportedNickname, report.reportedWithdrawn)],
    ['신고자', reportPersonLabel(report.reporterNickname, report.reporterWithdrawn)],
    ['신고한 곳', reportSourceLabel(report.sourceType)],
    ['신고일', formatAdminDate(report.createdAt)],
    ['상태', ADMIN_REPORT_STATUS_LABELS[report.status]],
    ['처리일', formatAdminDate(report.reviewedAt)],
  ];
  if (report.adminNote) rows.push(['관리자 메모', report.adminNote]);

  return (
    <GlassCard className="flex flex-col gap-4">
      <section aria-label="신고 사유">
        <h2 className="m-0 mb-1 text-caption font-semibold text-fg-muted">신고 사유</h2>
        <p className="m-0 whitespace-pre-wrap break-all text-body text-fg-strong">{report.reason || '-'}</p>
      </section>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="m-0 min-w-0 whitespace-pre-wrap break-all text-fg-strong">{value}</dd>
          </div>
        ))}
      </dl>
    </GlassCard>
  );
}
