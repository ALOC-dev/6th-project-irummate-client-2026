import { useQuery } from '@tanstack/react-query';

import { getMyVerification } from '../api/verificationApi';
import { rejectionMessage } from '../model/verificationState';

export const verificationQueryKeys = {
  all: ['verification'] as const,
  me: () => [...verificationQueryKeys.all, 'me'] as const,
};

// 내 인증 상태. 반려 사유를 보이려는 화면이 쓴다.
// 읽기에 실패해도 화면이 비지 않게, 반려 문구는 기본 안내로 대체한다.
export function useVerificationStatus(options: { enabled?: boolean } = {}) {
  const query = useQuery({
    queryKey: verificationQueryKeys.me(),
    queryFn: getMyVerification,
    enabled: options.enabled ?? true,
  });
  return {
    status: query.data?.status ?? null,
    rejectionText: rejectionMessage(query.data?.adminComment),
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
