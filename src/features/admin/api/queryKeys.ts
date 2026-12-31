// admin 쿼리 키. 목록 키는 공통 앞부분(users·certifications)을 두어, 승인·정지 뒤 목록 전체를 한 번에 다시 읽을 수 있게 한다.
// 인증 상세는 사진 주소가 5분 뒤 만료되므로 화면에서 캐시를 오래 두지 않는다(훅 PR에서 staleTime 0).
import type { AdminCertificationFilter } from './adminCertificationApi';
import type { AdminReportFilter } from './adminReportApi';

export const adminQueryKeys = {
  all: ['admin'] as const,
  users: () => [...adminQueryKeys.all, 'users'] as const,
  userPage: (page: number, size: number) => [...adminQueryKeys.users(), 'page', page, size] as const,
  user: (userId: string) => [...adminQueryKeys.users(), 'detail', userId] as const,
  certifications: () => [...adminQueryKeys.all, 'certifications'] as const,
  certificationPage: (filter: AdminCertificationFilter, page: number, size: number) =>
    [...adminQueryKeys.certifications(), 'page', filter.status ?? null, filter.semester ?? null, page, size] as const,
  certification: (certificationId: string) => [...adminQueryKeys.certifications(), 'detail', certificationId] as const,
  monitoring: () => [...adminQueryKeys.all, 'monitoring'] as const,
  monitoringSummary: () => [...adminQueryKeys.monitoring(), 'summary'] as const,
  monitoringUsers: () => [...adminQueryKeys.monitoring(), 'users'] as const,
  reports: () => [...adminQueryKeys.all, 'reports'] as const,
  reportPage: (filter: AdminReportFilter, page: number, size: number) =>
    [
      ...adminQueryKeys.reports(),
      'page',
      filter.status ?? null,
      filter.sourceType ?? null,
      filter.reportedUserId ?? null,
      page,
      size,
    ] as const,
  report: (reportId: string) => [...adminQueryKeys.reports(), 'detail', reportId] as const,
  matchingConfig: () => [...adminQueryKeys.all, 'matchingConfig'] as const,
  // 일정 목록은 dorm의 사용자용 조회를 쓰지만, 관리자 화면 캐시는 관리자 키 아래에 둔다(등록·수정 뒤 한 번에 다시 읽기).
  dormitorySchedules: () => [...adminQueryKeys.all, 'dormitorySchedules'] as const,
  dormitoryScheduleRange: (from: string, to: string) =>
    [...adminQueryKeys.dormitorySchedules(), 'range', from, to] as const,
  scheduleReviews: () => [...adminQueryKeys.dormitorySchedules(), 'reviews'] as const,
  faqs: () => [...adminQueryKeys.all, 'faqs'] as const,
};
