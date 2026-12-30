import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { blockUser, getBlockedUsers, unblockUser } from '../api/blockApi';

const blockKeys = { list: ['blocks'] as const };

export function useBlockedUsers() {
  return useQuery({ queryKey: blockKeys.list, queryFn: getBlockedUsers });
}

/** 내가 차단한 사람들의 번호. 아직 모르면 null. */
export function useBlockedUserIds(): ReadonlySet<string> | null {
  const { data } = useBlockedUsers();
  return useMemo(() => (data ? new Set(data.flatMap((user) => user.userId ?? [])) : null), [data]);
}

// 차단하면 추천 카드·모집 글·채팅방이 함께 바뀌므로 화면에 있는 값을 모두 다시 받는다.
function useBlockMutation(mutationFn: (userId: string) => Promise<void>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => void queryClient.invalidateQueries() });
}

export const useBlockUser = () => useBlockMutation(blockUser);
export const useUnblockUser = () => useBlockMutation(unblockUser);
