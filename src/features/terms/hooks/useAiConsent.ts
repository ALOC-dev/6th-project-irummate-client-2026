import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isAppError, type AppError } from '@shared/api';

import { changeAiConsent, findMyAiConsent } from '../api/termsApi';
import { toAiConsentAction } from '../model/aiConsent';

export const termsQueryKeys = {
  all: ['terms'] as const,
  aiConsent: () => [...termsQueryKeys.all, 'aiConsent'] as const,
};

export interface AiConsent {
  // 서버 값을 읽기 전에는 null
  agreed: boolean | null;
  isLoading: boolean;
  isChanging: boolean;
  // 바꾸기에 실패했을 때의 문구. 스위치는 이전 값으로 돌아간다.
  errorMessage: string | null;
  change(agreed: boolean): void;
}

const CHANGE_FAILED_MESSAGE = '설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요';

// MY 개인정보 설정의 AI 학습 활용 동의. 스위치는 누르는 즉시 바뀌고, 서버가 거절하면 되돌린다.
export function useAiConsent(): AiConsent {
  const queryClient = useQueryClient();
  const key = termsQueryKeys.aiConsent();
  const query = useQuery({ queryKey: key, queryFn: findMyAiConsent });

  const mutation = useMutation<void, AppError | Error, boolean, { previous: boolean | undefined }>({
    mutationFn: (agreed) => changeAiConsent(toAiConsentAction(agreed)),
    onMutate: async (agreed) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<boolean>(key);
      queryClient.setQueryData(key, agreed);
      return { previous };
    },
    onError: (_error, _agreed, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  const error = mutation.error;
  return {
    agreed: query.data ?? null,
    isLoading: query.isLoading,
    isChanging: mutation.isPending,
    errorMessage: error ? (isAppError(error) && error.kind === 'network' ? error.message : CHANGE_FAILED_MESSAGE) : null,
    change: (agreed) => {
      if (mutation.isPending) return;
      mutation.mutate(agreed);
    },
  };
}
