import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ADMIN_USERS_PAGE_SIZE, banUser, getUser, getUsers, unbanUser } from '../api/adminUserApi';
import { adminQueryKeys } from '../api/queryKeys';

// AD-02 사용자 목록 한 쪽(page는 0부터). 쪽을 넘기는 동안 앞 쪽을 그대로 보여 준다.
export function useAdminUserPage(page: number) {
  return useQuery({
    queryKey: adminQueryKeys.userPage(page, ADMIN_USERS_PAGE_SIZE),
    queryFn: () => getUsers(page),
    placeholderData: keepPreviousData,
  });
}

// AD-03 사용자 상세. 전화번호·학번이 들어 있어 화면을 떠나면 오래 두지 않는다.
export function useAdminUser(userId: string) {
  return useQuery({
    queryKey: adminQueryKeys.user(userId),
    queryFn: () => getUser(userId),
    gcTime: 60_000,
  });
}

// 정지·해제 뒤에는 목록과 상세(상태 표시)를 모두 다시 읽는다.
function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: adminQueryKeys.users() });
}

export function useBanUser(userId: string) {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (reason: string) => banUser(userId, reason.trim()),
    onSuccess: invalidate,
  });
}

export function useUnbanUser(userId: string) {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: () => unbanUser(userId),
    onSuccess: invalidate,
  });
}
