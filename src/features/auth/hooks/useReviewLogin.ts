import { useCallback, useRef, useState } from 'react';

import { toAppError, type AppError } from '@shared/api';

import { reviewLogin, type ReviewLoginRequest } from '../api/authApi';
import type { LoginAttempt } from '../model/authOperationCoordinator';
import { signupTokenStorage } from '../model/signupToken';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

export interface ReviewLogin {
  // 성공하면 사용자, 그 밖에는 null이다(실패 이유는 error). 이미 진행 중이면 새 요청을 보내지 않고 null이다.
  login(request: ReviewLoginRequest): Promise<SessionUser | null>;
  isLoggingIn: boolean;
  // 진행 중이던 요청의 실패(앱 오류). 새로 요청하거나 clearError를 부르면 지운다.
  error: AppError | null;
  // 요청 취소. 진행 중인 요청의 결과를 버리고 다시 요청할 수 있게 한다. 네트워크 요청 자체는 취소하지 못한다(ADR 0030).
  abandon(): void;
  clearError(): void;
}

// 스토어 심사 계정 로그인. 아이디와 비밀번호는 저장하거나 기록하지 않는다.
// 진행 상태와 결과는 이 훅을 부른 화면이 들고 있어, 입력 폼을 닫았다 다시 열어도 같은 요청의 결과를 보여 줄 수 있다.
export function useReviewLogin(): ReviewLogin {
  const { beginLogin, completeLogin } = useAuthActions();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  // 진행 중인(취소하지 않은) 요청. 하나만 보낸다.
  const attemptRef = useRef<LoginAttempt | null>(null);

  const login = useCallback(
    async (request: ReviewLoginRequest): Promise<SessionUser | null> => {
      if (attemptRef.current) return null;
      const attempt = beginLogin();
      attemptRef.current = attempt;
      setIsLoggingIn(true);
      setError(null);
      // 취소한 요청의 결과는 화면에 남기지 않는다.
      const settle = (next: AppError | null) => {
        if (attemptRef.current !== attempt) return;
        attemptRef.current = null;
        setIsLoggingIn(false);
        setError(next);
      };
      try {
        // 쿠키 정리가 진행 중이면 끝난 뒤 보낸다. 그 사이 취소했으면 보내지 않는다.
        await attempt.ready();
        if (!attempt.isCurrent()) {
          settle(null);
          return null;
        }
        const accessToken = await reviewLogin(request);
        // 그 사이 취소했거나 다른 로그인을 시작했으면 토큰을 쓰지 않는다. 임시 가입 토큰도 건드리지 않는다.
        if (!attempt.accept(accessToken)) {
          settle(null);
          return null;
        }
        signupTokenStorage.clear();
        const user = await completeLogin(accessToken, attempt);
        settle(null);
        return user;
      } catch (caught) {
        settle(attempt.isCurrent() ? toAppError(caught) : null);
        return null;
      } finally {
        attempt.finish();
      }
    },
    [beginLogin, completeLogin],
  );

  const abandon = useCallback(() => {
    const attempt = attemptRef.current;
    if (!attempt) return;
    attemptRef.current = null;
    attempt.abandon();
    setIsLoggingIn(false);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { login, isLoggingIn, error, abandon, clearError };
}
