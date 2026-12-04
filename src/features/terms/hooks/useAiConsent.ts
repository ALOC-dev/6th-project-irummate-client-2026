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
  // 동의 상태를 읽지 못했을 때의 문구. 이때 스위치는 쓸 수 없고 retry로 다시 읽는다.
  loadErrorMessage: string | null;
  change(agreed: boolean): void;
  retry(): void;
}

const CHANGE_FAILED_MESSAGE = '설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요';
const LOAD_FAILED_MESSAGE = '설정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요';

function messageOf(error: AppError | Error | null, fallback: string): string | null {
  if (!error) return null;
  return isAppError(error) && error.kind === 'network' ? error.message : fallback;
}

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

  return {
    agreed: query.data ?? null,
    isLoading: query.isLoading,
    isChanging: mutation.isPending,
    errorMessage: messageOf(mutation.error, CHANGE_FAILED_MESSAGE),
    // 값을 한 번이라도 읽었으면 다시 읽기 실패는 알리지 않는다(스위치는 그대로 쓸 수 있다).
    loadErrorMessage: query.data === undefined && !query.isFetching ? messageOf(query.error, LOAD_FAILED_MESSAGE) : null,
    change: (agreed) => {
      if (mutation.isPending) return;
      mutation.mutate(agreed);
    },
    retry: () => {
      void query.refetch();
    },
  };
}
