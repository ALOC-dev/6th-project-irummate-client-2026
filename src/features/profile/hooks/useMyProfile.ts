import { useQuery } from '@tanstack/react-query';

import { getProfile } from '../api/profileApi';

export const profileQueryKeys = {
  all: ['profile'] as const,
  me: () => [...profileQueryKeys.all, 'me'] as const,
};

// 내 프로필(닉네임·기본 정보). 가입 중 기본 정보 화면과 MY가 함께 쓴다.
export function useMyProfile() {
  return useQuery({ queryKey: profileQueryKeys.me(), queryFn: getProfile });
}
