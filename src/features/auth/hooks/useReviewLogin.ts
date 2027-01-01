import { useCallback, useRef, useState } from 'react';

import { reviewLogin, type ReviewLoginRequest } from '../api/authApi';
import { signupTokenStorage } from '../model/signupToken';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

export interface ReviewLogin {
  // 실패하면 오류를 던진다. 이미 진행 중이면 null이다.
  login(request: ReviewLoginRequest): Promise<SessionUser | null>;
  isLoggingIn: boolean;
}

// 스토어 심사 계정 로그인. 아이디와 비밀번호는 저장하거나 기록하지 않는다.
export function useReviewLogin(): ReviewLogin {
  const { completeLogin } = useAuthActions();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const runningRef = useRef(false);

  const login = useCallback(
    async (request: ReviewLoginRequest): Promise<SessionUser | null> => {
      if (runningRef.current) return null;
      runningRef.current = true;
      setIsLoggingIn(true);
      try {
        const accessToken = await reviewLogin(request);
        signupTokenStorage.clear();
        return await completeLogin(accessToken);
      } finally {
        runningRef.current = false;
        setIsLoggingIn(false);
      }
    },
    [completeLogin],
  );

  return { login, isLoggingIn };
}
