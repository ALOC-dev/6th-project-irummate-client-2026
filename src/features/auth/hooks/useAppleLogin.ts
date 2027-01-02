import { useCallback, useRef, useState } from 'react';

import { appleSignIn } from '@shared/platform';

import { appleLogin, appleNonce } from '../api/authApi';
import type { LoginAttempt } from '../model/authOperationCoordinator';
import { kakaoOAuthState } from '../model/kakaoOAuthState';
import { signupTokenStorage } from '../model/signupToken';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

// signup: 신규 회원. 임시 가입 토큰을 메모리에 두었고, 화면은 가입(약관) 화면으로 간다.
export type AppleLoginResult = { status: 'success'; user: SessionUser } | { status: 'signup' } | { status: 'cancelled' };

export interface AppleLogin {
  // 실패하면 오류를 던진다. 사용자가 Apple 로그인 창을 닫았거나, 이미 진행 중인데 다시 눌렀거나, 요청을 취소했으면 cancelled다(화면은 아무것도 하지 않음).
  login(): Promise<AppleLoginResult>;
  isLoggingIn: boolean;
  // 서버 응답(nonce, 로그인)을 기다리는 중. Apple 로그인 창이 열려 있는 동안은 false다. 화면은 오래 걸리면 요청 취소를 보인다(ADR 0030).
  isWaitingForServer: boolean;
  // 요청 취소. 기다리던 서버 응답의 결과를 버리고 다시 누를 수 있게 한다. 네트워크 요청 자체는 취소하지 못한다.
  abandon(): void;
}

// Apple 로그인(iOS 앱 전용). 서버 nonce 받기 → Apple 로그인 창 → 서버 로그인 → 로그인 완료(토큰 저장·사용자 확인).
// 화면 이동과 안내는 호출한 화면이 결과를 보고 한다. Apple에서 받은 토큰·코드와 nonce는 저장하거나 기록하지 않는다.
export function useAppleLogin(): AppleLogin {
  const { beginLogin, completeLogin } = useAuthActions();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isWaitingForServer, setIsWaitingForServer] = useState(false);
  // 진행 중인(취소하지 않은) 로그인. 버튼을 빠르게 두 번 눌러도 로그인 창은 한 번만 연다.
  const attemptRef = useRef<LoginAttempt | null>(null);

  const login = useCallback(async (): Promise<AppleLoginResult> => {
    if (attemptRef.current) return { status: 'cancelled' };
    kakaoOAuthState.clear();
    // 다른 로그인을 나중에 시작하거나 요청을 취소하면 이 결과는 버린다(ADR 0030). 버린 결과는 취소와 같이 아무것도 하지 않는다.
    const attempt = beginLogin();
    attemptRef.current = attempt;
    setIsLoggingIn(true);
    setIsWaitingForServer(true);
    try {
      const nonce = await appleNonce();
      // nonce를 기다리다 취소했으면 Apple 로그인 창을 열지 않는다.
      if (!attempt.isCurrent()) return { status: 'cancelled' };
      setIsWaitingForServer(false);
      const result = await appleSignIn.authorize(nonce);
      if (result.status === 'cancelled') return result;
      if (!attempt.isCurrent()) return { status: 'cancelled' };
      setIsWaitingForServer(true);
      const outcome = await appleLogin({ ...result.credential, nonce });
      if (outcome.status === 'signupRequired') {
        if (!attempt.isCurrent()) return { status: 'cancelled' };
        signupTokenStorage.set(outcome.signupToken, outcome.expiresIn);
        return { status: 'signup' };
      }
      if (!attempt.accept(outcome.accessToken)) return { status: 'cancelled' };
      signupTokenStorage.clear();
      const user = await completeLogin(outcome.accessToken, attempt);
      return { status: 'success', user };
    } catch (error) {
      // 버린 요청의 실패는 알리지 않는다.
      if (!attempt.isCurrent()) return { status: 'cancelled' };
      throw error;
    } finally {
      attempt.finish();
      // 취소한 뒤 다시 누른 로그인의 상태를 지우지 않는다.
      if (attemptRef.current === attempt) {
        attemptRef.current = null;
        setIsLoggingIn(false);
        setIsWaitingForServer(false);
      }
    }
  }, [beginLogin, completeLogin]);

  const abandon = useCallback(() => {
    const attempt = attemptRef.current;
    if (!attempt) return;
    attemptRef.current = null;
    attempt.abandon();
    setIsLoggingIn(false);
    setIsWaitingForServer(false);
  }, []);

  return { login, isLoggingIn, isWaitingForServer, abandon };
}
