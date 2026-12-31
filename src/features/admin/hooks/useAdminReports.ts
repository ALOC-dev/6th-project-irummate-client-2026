import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hideRecruitment } from '../api/adminRecruitmentApi';
import {
  ADMIN_REPORTS_PAGE_SIZE,
  findReport,
  findReports,
  reviewReport,
  type AdminReportReviewStatus,
  type AdminReportStatus,
} from '../api/adminReportApi';
import { adminQueryKeys } from '../api/queryKeys';

// AD-06 신고 목록 한 쪽(page는 0부터). 쪽·탭을 바꾸는 동안 앞 목록을 그대로 보여 준다.
export function useAdminReportPage(status: AdminReportStatus, page: number) {
  const filter = { status };
  return useQuery({
    queryKey: adminQueryKeys.reportPage(filter, page, ADMIN_REPORTS_PAGE_SIZE),
    queryFn: () => findReports(filter, page),
    placeholderData: keepPreviousData,
  });
}

// AD-06 신고 상세. 신고 사유(사용자가 쓴 글)가 들어 있어 화면을 떠나면 오래 두지 않는다.
export function useAdminReport(reportId: string) {
  return useQuery({
    queryKey: adminQueryKeys.report(reportId),
    queryFn: () => findReport(reportId),
    gcTime: 60_000,
  });
}

// 처리 뒤에는 신고 목록(탭별 건수·홈 건수 포함)과 상세를 다시 읽는다. 메모의 앞뒤 공백은 지우고, 빈 메모는 보내 지운다.
export function useReviewReport(reportId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ status, note }: { status: AdminReportReviewStatus; note: string }) =>
      reviewReport(reportId, status, note.trim()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.reports() }),
  });
}

// 신고된 모집글 숨김. 숨김 상태를 알려 주는 API가 없어 다시 읽을 것은 없다(이미 숨긴 글도 서버가 성공으로 답한다).
export function useHideRecruitment() {
  return useMutation({ mutationFn: (recruitmentId: string) => hideRecruitment(recruitmentId) });
}

// AD-01 홈의 신고 처리 대기 건수. 별도 API가 없어 대기 목록을 1건만 받아 전체 수(totalElements)를 쓴다.
const PENDING_COUNT_FILTER = { status: 'PENDING' } as const;

export function usePendingReportCount() {
  return useQuery({
    queryKey: adminQueryKeys.reportPage(PENDING_COUNT_FILTER, 0, 1),
    queryFn: () => findReports(PENDING_COUNT_FILTER, 0, 1),
    select: (page) => page.totalElements,
  });
}
