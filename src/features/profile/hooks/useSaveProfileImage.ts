import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { isProfileAvatarValue } from '@shared/lib';

import { updateProfile } from '../api/profileApi';
import { profileQueryKeys } from './useMyProfile';

export const PROFILE_IMAGE_MESSAGES = {
  failed: '프로필 사진을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요',
} as const;

export interface SaveProfileImage {
  // 저장에 성공하면 true
  save(profileImageUrl: string): Promise<boolean>;
  isSaving: boolean;
  error: string | null;
}

// 이루매 프로필 이미지 저장(PATCH /api/users/me의 profileImageUrl). 저장 뒤 내 프로필을 다시 불러온다.
export function useSaveProfileImage(): SaveProfileImage {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const save = useCallback(
    async (profileImageUrl: string) => {
      if (!isProfileAvatarValue(profileImageUrl) || inFlight.current) return false;
      inFlight.current = true;
      setIsSaving(true);
      setError(null);
      try {
        await updateProfile({ profileImageUrl });
        await queryClient.invalidateQueries({ queryKey: profileQueryKeys.me() });
        return true;
      } catch {
        setError(PROFILE_IMAGE_MESSAGES.failed);
        return false;
      } finally {
        inFlight.current = false;
        setIsSaving(false);
      }
    },
    [queryClient],
  );

  return { save, isSaving, error };
}
