import { readAccessTokenSubject } from './accessTokenSubject';

// 재발급으로 받은 접근 토큰이 지금 로그인한 사용자의 것인지 본다(ADR 0030).
// 재발급 쿠키가 늦게 온 다른 계정의 로그인 응답으로 바뀌었으면 재발급이 그 계정의 토큰을 준다.
// 그 토큰은 저장하지 않고, 그 토큰으로 원래 요청을 다시 보내지도 않는다(clientBindings가 거절).
// 로그인한 사용자가 없거나(앱 시작, 로그인 전) 토큰에서 사용자를 읽지 못하면 막지 않는다. 서버는 늘 사용자를 담은 JWT를 준다.
let expectedUserId: string | null = null;
let onMismatch: ((accessToken: string) => void) | null = null;

export class RefreshedTokenMismatchError extends Error {
  constructor() {
    super('재발급으로 다른 사용자의 토큰을 받았습니다.');
    this.name = 'RefreshedTokenMismatchError';
  }
}

export const refreshedTokenGuard = {
  // AuthContext가 로그인한 사용자가 바뀔 때마다 알린다(비로그인이면 null).
  expect(userId: string | null): void {
    expectedUserId = userId;
  },
  // 다른 사용자의 토큰이 오면 부를 함수. 해제 함수를 돌려준다.
  listen(listener: (accessToken: string) => void): () => void {
    onMismatch = listener;
    return () => {
      if (onMismatch === listener) onMismatch = null;
    };
  },
  // 받아도 되면 true. 아니면 등록한 함수를 부르고 false.
  check(accessToken: string): boolean {
    if (expectedUserId === null) return true;
    const subject = readAccessTokenSubject(accessToken);
    if (subject === null || subject === expectedUserId) return true;
    onMismatch?.(accessToken);
    return false;
  },
};
