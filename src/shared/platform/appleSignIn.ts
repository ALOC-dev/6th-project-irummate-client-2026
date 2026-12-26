import { SignInWithApple } from '@capacitor-community/apple-sign-in';

import { runtime } from './isNative';

export interface AppleCredential {
  identityToken: string;
  authorizationCode: string;
}

export type AppleSignInResult = { status: 'success'; credential: AppleCredential } | { status: 'cancelled' };

// 플러그인의 웹 구현에만 쓰는 값이다. iOS 앱은 앱 ID로 요청하므로 읽지 않지만 타입이 필수라 채운다.
const IOS_CLIENT_ID = 'com.irummate.app';

// Apple 로그인 창의 취소 코드(ASAuthorizationError.canceled). 플러그인이 오류 코드를 넘기지 않고
// 설명 문구(예: "...AuthorizationError error 1001.")로만 거절하므로 문구 안의 코드로 판별한다.
const CANCELLED_CODE_PATTERN = /\b1001\b/;

function isCancelled(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return CANCELLED_CODE_PATTERN.test(message);
}

// iOS 기본 Apple 로그인 창을 연다. iOS 앱에서만 쓴다(다른 기기는 버튼을 숨긴다).
// 범위(scopes)는 비워 이름·이메일을 요청하지 않는다. nonce는 서버가 준 값을 그대로 넘긴다(플러그인이 해시하지 않음).
// 받은 토큰·코드는 저장하거나 기록하지 않고 바로 돌려준다.
export const appleSignIn = {
  async authorize(nonce: string): Promise<AppleSignInResult> {
    if (runtime.platform() !== 'ios') throw new Error('Apple 로그인은 iOS 앱에서만 쓸 수 있습니다.');
    try {
      const { response } = await SignInWithApple.authorize({ clientId: IOS_CLIENT_ID, redirectURI: '', nonce });
      const { identityToken, authorizationCode } = response;
      if (!identityToken || !authorizationCode) throw new Error('Apple 로그인 결과를 받지 못했습니다.');
      return { status: 'success', credential: { identityToken, authorizationCode } };
    } catch (error) {
      if (isCancelled(error)) return { status: 'cancelled' };
      throw error;
    }
  },
};
