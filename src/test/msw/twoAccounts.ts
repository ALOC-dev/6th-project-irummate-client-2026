import { http } from 'msw';

import { serverUserBase } from './fixtures/session';
import { fail, ok } from './handlers/envelope';
import { server } from './server';

// 늦게 온 심사용 로그인 응답과 다른 로그인의 충돌 시험용 가짜 서버(ADR 0030).
// 계정 두 개(심사용 A, Apple B)와 기기의 재발급 쿠키 한 칸(jar)을 흉내 낸다. 로그인 응답이 도착하면 쿠키가 그 계정의 것으로 바뀐다.
// 심사용 로그인은 releaseReview()를 부를 때까지 붙잡는다. Apple은 holdApple()로 붙잡을 수 있다.

function gate() {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

export interface TwoAccountOptions {
  // Apple 로그인이 신규 회원(임시 가입 토큰)으로 답한다.
  appleNewMember?: boolean;
}

export function twoAccountServer({ appleNewMember = false }: TwoAccountOptions = {}) {
  // statusAsA: A의 접근 토큰으로 사용자를 물은 횟수(0이면 앱이 A의 토큰을 쓰지 않았다).
  // reviewCalls: 서버에 도착한 심사용 로그인 요청 수.
  const state = { jar: null as 'a' | 'b' | null, logoutCalls: 0, statusAsA: 0, reviewCalls: 0 };
  const review = gate();
  let apple = gate();
  apple.open();
  const user = (id: string) => ({ ...serverUserBase, id, detailsCompleted: true, certificationStatus: 'APPROVED' });
  server.use(
    http.post('*/api/auth/review/login', async () => {
      state.reviewCalls += 1;
      await review.promise;
      state.jar = 'a';
      return ok({ status: 'LOGIN_SUCCESS', accessToken: 'token-a' });
    }),
    http.get('*/api/auth/apple/nonce', () => ok('nonce')),
    http.post('*/api/auth/apple/login', async () => {
      await apple.promise;
      if (appleNewMember) return ok({ status: 'SIGNUP_REQUIRED', signupToken: 'signup-b', expiresIn: 600 });
      state.jar = 'b';
      return ok({ status: 'LOGIN_SUCCESS', accessToken: 'token-b' });
    }),
    http.get('*/api/auth/status', ({ request }) => {
      const auth = request.headers.get('Authorization');
      if (auth === 'Bearer token-a') {
        state.statusAsA += 1;
        return ok({ authenticated: true, user: user('user-a') });
      }
      if (auth === 'Bearer token-b') return ok({ authenticated: true, user: user('user-b') });
      return ok({ authenticated: false, user: null });
    }),
    http.post('*/api/auth/refresh', () => (state.jar ? ok({ accessToken: `token-${state.jar}` }) : fail(401, 'UNAUTHORIZED', '다시 로그인해 주세요.'))),
    http.post('*/api/auth/logout', () => {
      state.logoutCalls += 1;
      state.jar = null;
      return ok(null);
    }),
  );
  return {
    state,
    releaseReview: review.open,
    // 다음 Apple 로그인 응답을 풀어 줄 때까지 붙잡는다. 돌려받은 함수로 푼다.
    holdApple: () => {
      apple = gate();
      return apple.open;
    },
  };
}
