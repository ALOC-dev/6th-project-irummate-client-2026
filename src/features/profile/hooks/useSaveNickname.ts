import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { isAppError } from '@shared/api';

import { NICKNAME_ERROR_CODES, updateProfile } from '../api/profileApi';
import { isNicknameReady, NICKNAME_MESSAGES, normalizeNickname } from '../model/nicknameSchema';
import { profileQueryKeys } from './useMyProfile';

export interface UseSaveNicknameOptions {
  // 저장이 끝난 뒤 부른다. 가입 화면이 세션 재확인(auth의 useRevalidateSession)을 넘긴다.
  onSaved(): Promise<unknown> | void;
}

export interface SaveNickname {
  save(value: string): Promise<void>;
  isSaving: boolean;
  // 입력칸 아래 보일 서버 거절 문구(중복 등)
  error: string | null;
  clearError(): void;
}

// 닉네임 저장. 가입을 마치기 전까지는 몇 번이든 고칠 수 있다.
// 바꿀 수 없다는 응답(409 NICKNAME_ALREADY_SET)은 다른 기기에서 가입을 이미 마친 경우라 단계를 다시 판정하게 넘긴다.
export function useSaveNickname({ onSaved }: UseSaveNicknameOptions): SaveNickname {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 같은 렌더 안에서 두 번 눌러도 한 번만 보낸다.
  const inFlight = useRef(false);

  const save = useCallback(
    async (value: string) => {
      if (!isNicknameReady(value) || inFlight.current) return;
      inFlight.current = true;
      setIsSaving(true);
      setError(null);
      try {
        try {
          await updateProfile({ nickname: normalizeNickname(value) });
        } catch (caught) {
          if (!isAppError(caught) || caught.code !== NICKNAME_ERROR_CODES.alreadySet) {
            if (isAppError(caught) && caught.code === NICKNAME_ERROR_CODES.duplicate) setError(NICKNAME_MESSAGES.duplicate);
            else if (isAppError(caught) && caught.kind === 'validation') setError(NICKNAME_MESSAGES.invalid);
            else setError(isAppError(caught) ? caught.message : '잠시 후 다시 시도해 주세요.');
            return;
          }
        }
        await queryClient.invalidateQueries({ queryKey: profileQueryKeys.me() });
        await onSaved();
      } finally {
        inFlight.current = false;
        setIsSaving(false);
      }
    },
    [onSaved, queryClient],
  );

  const clearError = useCallback(() => setError(null), []);
  return { save, isSaving, error, clearError };
}
