import { useCallback, useRef, useState } from 'react';

import { toAppError } from '@shared/api';

import { cancelSignup, signup as signupRequest } from '../api/authApi';
import { StaleLoginError } from '../model/authOperationCoordinator';
import { signupTokenStorage } from '../model/signupToken';
import { isSignupTokenRejected, type SignupConsents } from '../model/socialLogin';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

// expired: 임시 가입 토큰이 없거나 만료됨. 화면은 안내 후 로그인 화면으로 보낸다.
export type SignupResult = { status: 'success'; user: SessionUser } | { status: 'expired' };

export interface Signup {
  // 소셜 로그인에서 받은 임시 가입 토큰이 아직 유효한지. 없으면(새로 고침·만료) 가입 화면을 열지 않는다.
  hasPendingSignup(): boolean;
  // 가입 요청 → 로그인 완료(접근 토큰 저장·사용자 확인). 그 밖의 실패는 앱 오류(AppError)를 던진다.
  signup(consents: SignupConsents): Promise<SignupResult>;
  // 가입을 그만둔다(임시 토큰을 지우고 서버에 취소를 알림). 로그인 화면으로 돌아갈 때 부른다.
  cancel(): void;
  isSubmitting: boolean;
}

// 신규 회원 가입(이슈 #160). 소셜 로그인이 SIGNUP_REQUIRED를 주면 훅이 토큰을 메모리에 두고, 가입 화면이 이 훅으로 가입한다.
// 가입 전에는 계정도 로그인 상태도 없다. 화면 이동은 호출한 화면이 결과를 보고 한다.
export function useSignup(): Signup {
  const { beginLogin, completeLogin } = useAuthActions();
  const [isSubmitting, setIsSubmitting] = useState(false);
  // 버튼을 빠르게 두 번 눌러도 가입 요청은 한 번만 보낸다.
  const runningRef = useRef(false);

  const signup = useCallback(async (consents: SignupConsents): Promise<SignupResult> => {
    const signupToken = signupTokenStorage.get();
    if (!signupToken) return { status: 'expired' };
    if (runningRef.current) throw new Error('가입 요청이 이미 진행 중입니다.');
    runningRef.current = true;
    setIsSubmitting(true);
    // 가입 응답도 재발급 쿠키를 심는다. 로그인과 같이 시도를 받는다(ADR 0030).
    const attempt = beginLogin();
    try {
      // 쿠키 정리가 진행 중이면 끝난 뒤 보낸다.
      await attempt.ready();
      let accessToken: string;
      try {
        accessToken = await signupRequest({ ...consents, signupToken });
      } catch (caught) {
        // 공개 클라이언트는 서버 오류를 앱 오류로 바꾸지 않고 던진다. 화면이 서버 문구를 보일 수 있게 여기서 바꾼다.
        const error = toAppError(caught);
        if (!isSignupTokenRejected(error)) throw error;
        signupTokenStorage.clear();
        return { status: 'expired' };
      }
      if (!attempt.accept(accessToken)) throw new StaleLoginError();
      // 계정이 생겼으니 임시 토큰은 더 쓰지 않는다. 로그인 완료(사용자 확인)가 실패하면 그 오류를 그대로 던진다.
      signupTokenStorage.clear();
      return { status: 'success', user: await completeLogin(accessToken, attempt) };
    } finally {
      attempt.finish();
      runningRef.current = false;
      setIsSubmitting(false);
    }
  }, [beginLogin, completeLogin]);

  const hasPendingSignup = useCallback(() => signupTokenStorage.get() !== null, []);
  const cancel = useCallback(() => {
    const signupToken = signupTokenStorage.get();
    signupTokenStorage.clear();
    // 서버가 임시 가입 기록을 바로 지우게 알린다. 실패해도 10분 뒤 서버가 정리하므로 기다리지 않고 무시한다.
    if (signupToken) cancelSignup(signupToken).catch(() => {});
  }, []);

  return { hasPendingSignup, signup, cancel, isSubmitting };
}
