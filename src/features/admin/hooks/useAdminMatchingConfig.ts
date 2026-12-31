import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getMatchDate, setMatchDate, type AdminMatchingConfig } from '../api/adminMatchingConfigApi';
import { adminQueryKeys } from '../api/queryKeys';

// AD-07 지금 설문·매칭 일정. 아직 정하지 않았으면 null.
export function useMatchingConfig() {
  return useQuery({
    queryKey: adminQueryKeys.matchingConfig(),
    queryFn: getMatchDate,
  });
}

// 저장 뒤에는 일정을 다시 읽어 화면을 서버 값으로 맞춘다.
export function useSetMatchingConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: AdminMatchingConfig) => setMatchDate(config),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.matchingConfig() }),
  });
}
