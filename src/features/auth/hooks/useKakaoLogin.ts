import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { env } from '@shared/config/env';
import { externalBrowser, runtime, webAuth } from '@shared/platform';

import { AgeConfirmationRequiredError, type AgeConfirmation } from '../model/ageConfirmation';
import { kakaoOAuthState } from '../model/kakaoOAuthState';

const KAKAO_AUTHORIZE_URL = 'https://kauth.kakao.com/oauth/authorize';

// 카카오 인증 주소. redirect_uri는 서버가 코드 교환에 쓰는 값과 같아야 한다(ADR 0003 결정 1).
// prompt=login은 카카오 로그인 기록이 있어도 로그인 화면을 띄운다(iOS 17.4 미만 대체 경로, ADR 0017).
export function buildKakaoAuthorizeUrl(state: string, options: { prompt?: 'login' } = {}): string {
  const query = new URLSearchParams({
    client_id: env.kakaoClientId,
    redirect_uri: env.kakaoRedirectUri,
    response_type: 'code',
    state,
  });
  if (options.prompt) query.set('prompt', options.prompt);
  return `${KAKAO_AUTHORIZE_URL}?${query.toString()}`;
}

function assignLocation(url: string): void {
  window.location.assign(url);
}

export interface UseKakaoLoginOptions {
  // 현재 창 이동. 테스트에서 바꿔 끼운다(jsdom은 페이지 이동을 하지 못함).
  redirect?: (url: string) => void;
}

export interface KakaoLogin {
  // 만 14세 확인을 받은 뒤에 부른다. 없으면 카카오로 가지 않고 AgeConfirmationRequiredError로 거부한다.
  login(age?: AgeConfirmation): Promise<void>;
  isStarting: boolean;
}

// 카카오 인증 시작. 웹은 현재 창을 카카오로 이동한다.
// iOS는 ASWebAuthenticationSession으로 콜백 주소를 직접 받는다(ADR 0017). 17.4 미만은 앱 안 브라우저 + Universal Link다.
// Android는 앱 안 브라우저 + App Links이고, 받은 주소는 PlatformBridge가 콜백 화면으로 보낸다(ADR 0008).
export function useKakaoLogin({ redirect = assignLocation }: UseKakaoLoginOptions = {}): KakaoLogin {
  const [isStarting, setIsStarting] = useState(false);
  const navigate = useNavigate();

  const login = useCallback(async (age?: AgeConfirmation) => {
    if (!age) throw new AgeConfirmationRequiredError();
    setIsStarting(true);
    const state = kakaoOAuthState.issue(age);
    try {
      // MSW 개발 모드: 카카오에 가지 않고 가짜 코드로 바로 콜백 화면에 간다.
      if (env.enableMocks) {
        redirect(`${paths.kakaoCallback}?${new URLSearchParams({ code: 'msw-code', state }).toString()}`);
        return;
      }
      const url = buildKakaoAuthorizeUrl(state);
      if (runtime.platform() === 'ios') {
        const callback = new URL(env.kakaoRedirectUri);
        const result = await webAuth.start({ url, callbackHost: callback.hostname, callbackPath: callback.pathname });
        if (result.status === 'success') {
          const returned = new URL(result.url);
          if (returned.origin !== callback.origin || returned.pathname !== callback.pathname) {
            throw new Error('카카오 로그인 콜백 주소가 다릅니다.');
          }
          // state 대조와 코드 교환은 콜백 화면이 한다.
          void navigate(`${paths.kakaoCallback}${returned.search}`, { replace: true });
          return;
        }
        if (result.status === 'unsupported') await externalBrowser.open(buildKakaoAuthorizeUrl(state, { prompt: 'login' }));
        setIsStarting(false);
        return;
      }
      if (runtime.isNative()) {
        await externalBrowser.open(url);
        // 앱은 화면이 그대로 남는다. 사용자가 브라우저를 닫고 돌아와도 다시 누를 수 있게 한다.
        setIsStarting(false);
        return;
      }
      redirect(url);
    } catch (error) {
      setIsStarting(false);
      throw error;
    }
  }, [redirect, navigate]);

  return { login, isStarting };
}
