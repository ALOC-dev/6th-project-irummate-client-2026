import type { AuthHandlers } from '@shared/api';

import { authEvents } from './authEvents';
import { RefreshedTokenMismatchError, refreshedTokenGuard } from './refreshedTokenGuard';
import { tokenStorage } from './tokenStorage';

// app/main.tsx가 registerAuthHandlers에 넘기는 함수 묶음. 통신 계층은 이것으로만 토큰에 닿는다.
export const authClientBindings: AuthHandlers = {
  getAccessToken: () => tokenStorage.get(),
  // 재발급 결과만 여기로 온다. 다른 사용자의 토큰이면 저장하지 않고 던져서, 통신 계층이 그 토큰으로 원래 요청을 다시 보내지 않게 한다(ADR 0030).
  setAccessToken: (token) => {
    if (!refreshedTokenGuard.check(token)) throw new RefreshedTokenMismatchError();
    tokenStorage.set(token);
  },
  clearAccessToken: () => tokenStorage.clear(),
  onAuthExpired: () => authEvents.emit('expired'),
  onTokenRefreshed: () => authEvents.emit('tokenRefreshed'),
};

// 공개 계약: 채팅 소켓 연결에 쓰는 접근 토큰 읽기.
export async function getAccessToken(): Promise<string | null> {
  return tokenStorage.get();
}
