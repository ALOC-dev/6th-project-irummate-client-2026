import { useCallback, useRef, useState } from 'react';

import { appleSignIn } from '@shared/platform';

import { appleLogin, appleNonce } from '../api/authApi';
import { AgeConfirmationRequiredError, type AgeConfirmation } from '../model/ageConfirmation';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

export type AppleLoginResult = { status: 'success'; user: SessionUser } | { status: 'cancelled' };

export interface AppleLogin {
  // 실패하면 오류를 던진다. 사용자가 Apple 로그인 창을 닫았거나, 이미 진행 중인데 다시 눌렀으면 cancelled다(화면은 아무것도 하지 않음).
  // 만 14세 확인을 받은 뒤에 부른다. 없으면 Apple 로그인 창을 열지 않고 AgeConfirmationRequiredError로 거부한다.
  login(age?: AgeConfirmation): Promise<AppleLoginResult>;
  isLoggingIn: boolean;
}

// Apple 로그인(iOS 앱 전용). 서버 nonce 받기 → Apple 로그인 창 → 서버 로그인 → 로그인 완료(토큰 저장·사용자 확인).
// 화면 이동과 안내는 호출한 화면이 결과를 보고 한다. Apple에서 받은 토큰·코드와 nonce는 저장하거나 기록하지 않는다.
export function useAppleLogin(): AppleLogin {
  const { completeLogin } = useAuthActions();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  // 버튼을 빠르게 두 번 눌러도 로그인 창은 한 번만 연다(상태 갱신 전에 들어온 두 번째 누름을 막음).
  const runningRef = useRef(false);

  const login = useCallback(async (age?: AgeConfirmation): Promise<AppleLoginResult> => {
    if (!age) throw new AgeConfirmationRequiredError();
    if (runningRef.current) return { status: 'cancelled' };
    runningRef.current = true;
    setIsLoggingIn(true);
    try {
      const nonce = await appleNonce();
      const result = await appleSignIn.authorize(nonce);
      if (result.status === 'cancelled') return result;
      const accessToken = await appleLogin({ ...result.credential, nonce, ...age });
      const user = await completeLogin(accessToken);
      return { status: 'success', user };
    } finally {
      runningRef.current = false;
      setIsLoggingIn(false);
    }
  }, [completeLogin]);

  return { login, isLoggingIn };
}
