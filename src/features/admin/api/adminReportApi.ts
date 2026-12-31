// 관리자 신고 API. 경로는 서버 ReportController의 관리자 부분, 함수 이름은 그 메서드(findReports·findReport·review)에 맞춘다.
// review는 이름이 넓어 reviewReport(서버 ReportService와 같은 이름)로 둔다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { pickKnown, readFlag, readOptionalText, readPageInfo, readText, type AdminPageInfo } from './adminApiValues';

type ReportResponse = components['schemas']['ReportResponseDto'];
type ReportsResponse = components['schemas']['ReportsResponseDto'];
type ReportReviewRequest = components['schemas']['ReportReviewRequestDto'];

export const ADMIN_REPORT_STATUSES = ['PENDING', 'REVIEWED', 'ACTION_TAKEN', 'DISMISSED'] as const;
// 서버 ReportStatus
export type AdminReportStatus = (typeof ADMIN_REPORT_STATUSES)[number];

// 서버 기본값(page 0, size 20)과 같다. size는 1~100.
export const ADMIN_REPORTS_PAGE_SIZE = 20;
// 서버 ReportReviewRequestDto.adminNote 제한
export const ADMIN_REPORT_NOTE_MAX_LENGTH = 500;

export interface AdminReport {
  reportId: string;
  reporterId: string;
  reporterNickname: string | null;
  reportedId: string;
  reportedNickname: string | null;
  // 신고한 곳(예: RECRUITMENT·MATCHING_PROFILE·CHAT_MESSAGE). 서버에 정해진 값 목록이 없어 문자열 그대로 둔다.
  sourceType: string;
  sourceId: string | null;
  reason: string;
  createdAt: string;
  reporterWithdrawn: boolean;
  reportedWithdrawn: boolean;
  status: AdminReportStatus;
  reviewedAt: string | null;
  adminNote: string | null;
}

export interface AdminReportPage extends AdminPageInfo {
  reports: AdminReport[];
}

// 모두 선택. 없으면 거르지 않는다.
export interface AdminReportFilter {
  status?: AdminReportStatus;
  sourceType?: string;
  // 신고 대상 사용자 ID
  reportedUserId?: string;
}

function toAdminReport(data: ReportResponse): AdminReport | null {
  if (typeof data.reportId !== 'string' || !data.reportId) return null;
  const status = pickKnown<AdminReportStatus | 'UNKNOWN'>(data.status, ADMIN_REPORT_STATUSES, 'UNKNOWN');
  if (status === 'UNKNOWN') return null;
  return {
    reportId: data.reportId,
    reporterId: readText(data.reporterId),
    reporterNickname: readOptionalText(data.reporterNickname),
    reportedId: readText(data.reportedId),
    reportedNickname: readOptionalText(data.reportedNickname),
    sourceType: readText(data.sourceType),
    sourceId: readOptionalText(data.sourceId),
    reason: readText(data.reason),
    createdAt: readText(data.createdAt),
    reporterWithdrawn: readFlag(data.reporterWithdrawn),
    reportedWithdrawn: readFlag(data.reportedWithdrawn),
    status,
    reviewedAt: readOptionalText(data.reviewedAt),
    adminNote: readOptionalText(data.adminNote),
  };
}

function requireReport(data: ReportResponse | null | undefined): AdminReport {
  const report = data ? toAdminReport(data) : null;
  if (!report) throw new Error('신고 응답을 읽을 수 없습니다.');
  return report;
}

// GET /api/admin/reports (operationId: findReports). 응답에 hasNext가 없어 page·totalPages로 계산한다.
export async function findReports(
  filter: AdminReportFilter,
  page: number,
  size: number = ADMIN_REPORTS_PAGE_SIZE,
): Promise<AdminReportPage> {
  const response = await apiClient.get<ApiEnvelope<ReportsResponse | null>>('/api/admin/reports', {
    params: { status: filter.status, sourceType: filter.sourceType, reportedUserId: filter.reportedUserId, page, size },
  });
  const data: ReportsResponse = unwrap(response.data) ?? {};
  const reports = (data.content ?? []).map(toAdminReport).filter((item): item is AdminReport => item !== null);
  return { reports, ...readPageInfo(data) };
}

// GET /api/admin/reports/{reportId} (operationId: findReport). 없으면 404 REPORT_NOT_FOUND.
export async function findReport(reportId: string): Promise<AdminReport> {
  const response = await apiClient.get<ApiEnvelope<ReportResponse | null>>(
    `/api/admin/reports/${encodeURIComponent(reportId)}`,
  );
  return requireReport(unwrap(response.data));
}

// 처리 결과로 고를 수 있는 상태. 서버는 PENDING으로 되돌리는 요청을 400으로 거절한다.
export type AdminReportReviewStatus = Exclude<AdminReportStatus, 'PENDING'>;

// PATCH /api/admin/reports/{reportId} (operationId: review). 처리 상태는 필수, 메모는 선택(500자, 빈 값은 서버가 지움).
// 이미 처리한 신고도 다시 처리할 수 있다(상태·메모를 덮어씀).
// 처리해도 계정 정지는 자동으로 되지 않는다. 정지는 사용자 API(banUser)를 따로 부른다.
export async function reviewReport(
  reportId: string,
  status: AdminReportReviewStatus,
  adminNote?: string,
): Promise<AdminReport> {
  const body: ReportReviewRequest = adminNote === undefined ? { status } : { status, adminNote };
  const response = await apiClient.patch<ApiEnvelope<ReportResponse | null>>(
    `/api/admin/reports/${encodeURIComponent(reportId)}`,
    body,
  );
  return requireReport(unwrap(response.data));
}
