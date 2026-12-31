import { useQuery } from '@tanstack/react-query';

import { getCertifications } from '../api/adminCertificationApi';
import { getMonitoringSummary, getMonitoringUsers } from '../api/adminMonitoringApi';
import { adminQueryKeys } from '../api/queryKeys';

// AD-05 매칭·채팅 요약. 서버가 부를 때마다 새로 센다(기간 없음, 누적).
export function useMonitoringSummary() {
  return useQuery({
    queryKey: adminQueryKeys.monitoringSummary(),
    queryFn: getMonitoringSummary,
  });
}

// AD-05 사용자별 수치. 페이지 나눔 없이 이용 중인 사용자 전체가 온다.
export function useMonitoringUsers() {
  return useQuery({
    queryKey: adminQueryKeys.monitoringUsers(),
    queryFn: getMonitoringUsers,
  });
}

// AD-01 홈의 인증 대기 건수. 별도 API가 없어 대기 목록을 1건만 받아 전체 수(totalElements)를 쓴다.
// 인증 목록 키 아래에 두어, 승인·반려 뒤 목록과 함께 다시 읽힌다.
const PENDING_COUNT_FILTER = { status: 'PENDING' } as const;

export function usePendingCertificationCount() {
  return useQuery({
    queryKey: adminQueryKeys.certificationPage(PENDING_COUNT_FILTER, 0, 1),
    queryFn: () => getCertifications(PENDING_COUNT_FILTER, 0, 1),
    select: (page) => page.totalElements,
  });
}
