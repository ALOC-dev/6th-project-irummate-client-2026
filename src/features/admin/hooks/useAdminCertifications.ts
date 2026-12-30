import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  ADMIN_CERTIFICATIONS_PAGE_SIZE,
  approveCertification,
  getCertification,
  getCertifications,
  rejectCertification,
  type AdminCertificationStatus,
} from '../api/adminCertificationApi';
import { adminQueryKeys } from '../api/queryKeys';
import { certificationReviewFailure } from '../model/adminCertificationDisplay';

// AD-04 인증 목록 한 쪽(page는 0부터). 쪽·탭을 바꾸는 동안 앞 목록을 그대로 보여 준다.
export function useAdminCertificationPage(status: AdminCertificationStatus, page: number) {
  const filter = { status };
  return useQuery({
    queryKey: adminQueryKeys.certificationPage(filter, page, ADMIN_CERTIFICATIONS_PAGE_SIZE),
    queryFn: () => getCertifications(filter, page),
    placeholderData: keepPreviousData,
  });
}

// AD-04 인증 상세. 사진 주소가 5분 뒤 만료되므로 화면을 열 때마다 새로 받고, 떠나면 오래 두지 않는다.
export function useAdminCertification(certificationId: string) {
  return useQuery({
    queryKey: adminQueryKeys.certification(certificationId),
    queryFn: () => getCertification(certificationId),
    staleTime: 0,
    gcTime: 60_000,
  });
}

// 심사 뒤에는 인증 목록·상세와, 사용자 화면의 인증 상태를 다시 읽는다.
// 다른 관리자가 먼저 처리해 실패했을 때도 최신 상태를 보여 주려고 다시 읽는다.
function useInvalidateReview() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.certifications() }),
      queryClient.invalidateQueries({ queryKey: adminQueryKeys.users() }),
    ]);
}

// expectedVersion은 상세에서 받은 version. 화면을 연 뒤 다른 관리자가 처리했으면 서버가 409로 막는다.
export function useApproveCertification(certificationId: string) {
  const invalidate = useInvalidateReview();
  return useMutation({
    mutationFn: (expectedVersion: number) => approveCertification(certificationId, expectedVersion),
    onSuccess: invalidate,
    onError: (error) => {
      if (certificationReviewFailure(error, 'approve').stale) void invalidate();
    },
  });
}

export function useRejectCertification(certificationId: string) {
  const invalidate = useInvalidateReview();
  return useMutation({
    mutationFn: ({ expectedVersion, comment }: { expectedVersion: number; comment: string }) =>
      rejectCertification(certificationId, expectedVersion, comment.trim()),
    onSuccess: invalidate,
    onError: (error) => {
      if (certificationReviewFailure(error, 'reject').stale) void invalidate();
    },
  });
}
