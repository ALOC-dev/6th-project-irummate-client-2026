import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { addFaqs, changeFaqActive, listFaqs, seedFaqs, type AdminFaqInput } from '../api/adminFaqApi';
import { adminQueryKeys } from '../api/queryKeys';
import { trimFaqInput } from '../model/adminFaqDisplay';

// AD-09 FAQ 전체(꺼진 것 포함). 페이지 나눔 없음.
export function useAdminFaqs() {
  return useQuery({ queryKey: adminQueryKeys.faqs(), queryFn: listFaqs });
}

// 추가·기본 넣기·켜기 끄기 뒤에는 목록을 다시 읽는다.
function useInvalidateFaqs() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.faqs() });
}

export function useAddFaqs() {
  const invalidate = useInvalidateFaqs();
  return useMutation({
    mutationFn: (faqs: AdminFaqInput[]) => addFaqs(faqs.map(trimFaqInput)),
    onSuccess: invalidate,
  });
}

export function useSeedFaqs() {
  const invalidate = useInvalidateFaqs();
  return useMutation({ mutationFn: seedFaqs, onSuccess: invalidate });
}

// 실패해도 다시 읽어, 스위치가 서버 값으로 돌아가게 한다.
export function useChangeFaqActive() {
  const invalidate = useInvalidateFaqs();
  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) => changeFaqActive(id, active),
    onSettled: invalidate,
  });
}
