import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

import { toAppError, type AppError } from '@shared/api';

import { kakaoCallback } from '../api/authApi';
import { StaleLoginError } from '../model/authOperationCoordinator';
import { kakaoOAuthState } from '../model/kakaoOAuthState';
import { signupTokenStorage } from '../model/signupToken';
import type { SessionUser } from '../model/types';
import { useAuthActions } from './useAuthActions';

// cancelled: 사용자가 카카오 화면에서 취소함. invalid: 코드가 없거나 state가 맞지 않음(위조·만료·다른 탭).
// failed: 코드 교환이나 사용자 확인이 실패함(error에 앱 오류).
// signup: 신규 회원. 임시 가입 토큰을 메모리에 두었고, 화면은 가입(약관) 화면으로 간다. 아직 로그인 상태가 아니다.
export type KakaoCallbackFailure = 'cancelled' | 'invalid' | 'failed';

export type KakaoCallbackResult =
  | { status: 'pending' }
  | { status: 'success'; user: SessionUser }
  | { status: 'signup' }
  | { status: 'error'; reason: KakaoCallbackFailure; error?: AppError };

// 카카오가 돌려보낸 주소(?code=…&state=…)를 처리한다. 화면 이동은 호출한 화면이 결과를 보고 한다.
export function useKakaoCallback(): KakaoCallbackResult {
  const { search } = useLocation();
  const { beginLogin, completeLogin } = useAuthActions();
  const [result, setResult] = useState<KakaoCallbackResult>({ status: 'pending' });
  // 1학기 방식: 개발 모드(StrictMode)에서 effect가 두 번 돌아도 코드 교환은 한 번만 한다. 인가 코드는 일회용이다.
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const params = new URLSearchParams(search);
    const code = params.get('code');
    // state는 결과와 상관없이 여기서 지운다(같은 값으로 다시 들어오지 못하게).
    const stateMatched = kakaoOAuthState.consume(params.get('state'));

    if (params.get('error')) {
      setResult({ status: 'error', reason: 'cancelled' });
      return;
    }
    if (!code || !stateMatched) {
      setResult({ status: 'error', reason: 'invalid' });
      return;
    }

    // 코드 교환 응답은 재발급 쿠키를 심는다. 이전에 시작한 로그인(예: 응답을 기다리던 심사용 로그인)은 무효가 된다(ADR 0030).
    const attempt = beginLogin();
    // 쿠키 정리가 진행 중이면 끝난 뒤 코드를 교환한다.
    attempt
      .ready()
      .then(() => kakaoCallback(code))
      .then(async (outcome) => {
        if (outcome.status === 'signupRequired') {
          if (!attempt.isCurrent()) throw new StaleLoginError();
          signupTokenStorage.set(outcome.signupToken, outcome.expiresIn);
          setResult({ status: 'signup' });
          return;
        }
        if (!attempt.accept(outcome.accessToken)) throw new StaleLoginError();
        signupTokenStorage.clear();
        setResult({ status: 'success', user: await completeLogin(outcome.accessToken, attempt) });
      })
      .catch((error: unknown) => setResult({ status: 'error', reason: 'failed', error: toAppError(error) }))
      .finally(() => attempt.finish());
  }, [search, beginLogin, completeLogin]);

  return result;
}
