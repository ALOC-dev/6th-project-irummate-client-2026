import { useCallback, useRef, useState } from 'react';

import { appleSignIn } from '@shared/platform';

import { appleLogin, appleNonce } from '../api/authApi';
import { signupTokenStorage } from '../model/signupToken';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

// signup: 신규 회원. 임시 가입 토큰을 메모리에 두었고, 화면은 가입(약관) 화면으로 간다.
export type AppleLoginResult = { status: 'success'; user: SessionUser } | { status: 'signup' } | { status: 'cancelled' };

export interface AppleLogin {
  // 실패하면 오류를 던진다. 사용자가 Apple 로그인 창을 닫았거나, 이미 진행 중인데 다시 눌렀으면 cancelled다(화면은 아무것도 하지 않음).
  login(): Promise<AppleLoginResult>;
  isLoggingIn: boolean;
}

// Apple 로그인(iOS 앱 전용). 서버 nonce 받기 → Apple 로그인 창 → 서버 로그인 → 로그인 완료(토큰 저장·사용자 확인).
// 화면 이동과 안내는 호출한 화면이 결과를 보고 한다. Apple에서 받은 토큰·코드와 nonce는 저장하거나 기록하지 않는다.
export function useAppleLogin(): AppleLogin {
  const { completeLogin } = useAuthActions();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  // 버튼을 빠르게 두 번 눌러도 로그인 창은 한 번만 연다(상태 갱신 전에 들어온 두 번째 누름을 막음).
  const runningRef = useRef(false);

  const login = useCallback(async (): Promise<AppleLoginResult> => {
    if (runningRef.current) return { status: 'cancelled' };
    runningRef.current = true;
    setIsLoggingIn(true);
    try {
      const nonce = await appleNonce();
      const result = await appleSignIn.authorize(nonce);
      if (result.status === 'cancelled') return result;
      const outcome = await appleLogin({ ...result.credential, nonce });
      if (outcome.status === 'signupRequired') {
        signupTokenStorage.set(outcome.signupToken, outcome.expiresIn);
        return { status: 'signup' };
      }
      signupTokenStorage.clear();
      const user = await completeLogin(outcome.accessToken);
      return { status: 'success', user };
    } finally {
      runningRef.current = false;
      setIsLoggingIn(false);
    }
  }, [completeLogin]);

  return { login, isLoggingIn };
}
