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

// iOS 앱 전용 플러그인(ios/App/App/WebAuthPlugin.swift). ASWebAuthenticationSession으로 인증 주소를 열고 https 콜백 주소를 받는다.
const WebAuth = registerPlugin<WebAuthPlugin>('WebAuth');

function errorCodeOf(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
}

// 사용자 취소와 미지원(iOS 17.4 미만, iOS 앱이 아님)은 결과로 돌려주고, 그 밖의 실패는 던진다.
export const webAuth = {
  async start(options: WebAuthStartOptions): Promise<WebAuthResult> {
    if (runtime.platform() !== 'ios') return { status: 'unsupported' };
    try {
      const { url } = await WebAuth.start(options);
      return { status: 'success', url };
    } catch (error) {
      const code = errorCodeOf(error);
      if (code === 'CANCELLED') return { status: 'cancelled' };
      if (code === 'UNSUPPORTED') return { status: 'unsupported' };
      throw error;
    }
  },
};
