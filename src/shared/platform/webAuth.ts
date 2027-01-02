import { registerPlugin } from '@capacitor/core';

import { runtime } from './isNative';

export interface WebAuthStartOptions {
  url: string;
  callbackHost: string;
  callbackPath: string;
}

export type WebAuthResult = { status: 'success'; url: string } | { status: 'cancelled' } | { status: 'unsupported' };

interface WebAuthPlugin {
  start(options: WebAuthStartOptions): Promise<{ url: string }>;
}

// 앱 전용 플러그인. 인증 주소를 열고 https 콜백 주소를 직접 받는다. 사용자 조작 없는 자동 이동도 앱 연결에 기대지 않는다.
// iOS: ASWebAuthenticationSession(ios/App/App/WebAuthPlugin.swift, ADR 0017)
// Android: Chrome 인증 탭(android/.../WebAuthPlugin.java, ADR 0034)
const WebAuth = registerPlugin<WebAuthPlugin>('WebAuth');

function errorCodeOf(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
}

// 사용자 취소와 미지원은 결과로 돌려주고, 그 밖의 실패는 던진다.
// 미지원: 웹, iOS 17.4 미만, 인증 탭을 지원하지 않는 Android 브라우저,
// 브라우저가 콜백 도메인 연결이 맞지 않다고 판단함(VERIFICATION_FAILED, Android). 호출한 쪽은 앱 안 브라우저 + 앱 연결로 돌아간다.
// 연결 확인 시간 초과(VERIFICATION_TIMED_OUT, Android)는 실패로 던진다. 대체 경로는 카카오 로그인을 다시 해야 하고
// 그동안 앱이 종료되면 state를 잃으므로, 로그인 화면에서 안내하고 다시 누르게 한다(ADR 0034 결정 3).
export const webAuth = {
  async start(options: WebAuthStartOptions): Promise<WebAuthResult> {
    if (!runtime.isNative()) return { status: 'unsupported' };
    try {
      const { url } = await WebAuth.start(options);
      return { status: 'success', url };
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === 'CANCELLED') return { status: 'cancelled' };
      if (code === 'UNSUPPORTED' || code === 'VERIFICATION_FAILED') return { status: 'unsupported' };
      throw error;
    }
  },
};
