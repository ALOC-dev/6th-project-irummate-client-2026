import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { isAppError, type AppError } from '@shared/api';

import { toOptionalConsentAction, type OptionalConsentAction } from '../model/aiConsent';

export interface OptionalConsent {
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

interface OptionalConsentSource {
  queryKey: QueryKey;
  find(): Promise<boolean>;
  change(action: OptionalConsentAction): Promise<void>;
  // 바꾸기 요청이 끝난 뒤(실패 포함) 부른다. 응답만 잃었을 수 있어 실패해도 다른 곳이 기억한 동의 여부는 믿지 않는다.
  onSettled?: (() => void) | undefined;
}

const CHANGE_FAILED_MESSAGE = '설정을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요';
const LOAD_FAILED_MESSAGE = '설정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요';

function messageOf(error: AppError | Error | null, fallback: string): string | null {
  if (!error) return null;
  return isAppError(error) && error.kind === 'network' ? error.message : fallback;
}

// MY 개인정보 동의 관리의 선택 동의 스위치. 누르는 즉시 바뀌고, 서버가 거절하면 되돌린다.
export function useOptionalConsent({ queryKey, find, change, onSettled }: OptionalConsentSource): OptionalConsent {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey, queryFn: find });

  const mutation = useMutation<void, AppError | Error, boolean, { previous: boolean | undefined }>({
    mutationFn: (agreed) => change(toOptionalConsentAction(agreed)),
    onMutate: async (agreed) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<boolean>(queryKey);
      queryClient.setQueryData(queryKey, agreed);
      return { previous };
    },
    onError: (_error, _agreed, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => {
      onSettled?.();
      return queryClient.invalidateQueries({ queryKey });
    },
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
