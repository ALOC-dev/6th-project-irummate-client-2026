import { http } from 'msw';

import { serverUserBase } from './fixtures/session';
import { fail, ok } from './handlers/envelope';
import { server } from './server';

// 늦게 온 심사용 로그인 응답과 다른 로그인의 충돌 시험용 가짜 서버(ADR 0030).
// 계정 두 개(심사용 A, Apple B), 서버의 로그인 세션, 기기의 재발급 쿠키 한 칸(jar)을 흉내 낸다.
// 로그인 응답이 도착하면 그 계정의 세션이 생기고 쿠키가 그 세션의 것으로 바뀐다. 재발급은 쿠키의 세션이 살아 있을 때만 된다.
// 로그아웃 scope=token은 헤더 토큰의 세션만 끊고 쿠키는 그대로 둔다. 기본 로그아웃은 쿠키의 세션을 끊고 쿠키를 지운다.
// 심사용 로그인은 releaseReview()를 부를 때까지 붙잡는다. Apple 로그인, A의 사용자 확인, scope=token 로그아웃은 hold…()로 붙잡을 수 있다.

type Account = 'a' | 'b';

function gate() {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

function opened() {
  const g = gate();
  g.open();
  return g;
}

// 서버처럼 subject에 사용자 id를 담은 접근 토큰(서명은 흉내만).
export function accountToken(account: Account): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode({ sub: `user-${account}` })}.signature`;
}

function accountOf(authorization: string | null): Account | null {
  if (authorization === `Bearer ${accountToken('a')}`) return 'a';
  if (authorization === `Bearer ${accountToken('b')}`) return 'b';
  return null;
}

export interface TwoAccountOptions {
  // Apple 로그인이 신규 회원(임시 가입 토큰)으로 답한다.
  appleNewMember?: boolean;
  // 심사용 로그인이 어느 계정으로 로그인되는지. 'b'면 Apple과 같은 계정이다.
  reviewAs?: Account;
  // A의 사용자 확인(상태 조회)이 붙잡힌 뒤 실패(500)한다.
  failStatusA?: boolean;
}

export function twoAccountServer({ appleNewMember = false, reviewAs = 'a', failStatusA = false }: TwoAccountOptions = {}) {
  // statusAsA: A의 접근 토큰으로 사용자를 물은 횟수(0이면 앱이 A의 토큰을 쓰지 않았다).
  // reviewCalls: 서버에 도착한 심사용 로그인 요청 수.
  // tokenLogouts: scope=token으로 끊은 세션의 계정(도착 순서). cookieLogouts: 기본 로그아웃 수.
  const state = {
    jar: null as Account | null,
    alive: new Set<Account>(),
    statusAsA: 0,
    reviewCalls: 0,
    tokenLogouts: [] as Account[],
    cookieLogouts: 0,
  };
  const review = gate();
  let apple = opened();
  let statusA = opened();
  let tokenLogout = opened();
  const signIn = (account: Account) => {
    state.alive.add(account);
    state.jar = account;
    return ok({ status: 'LOGIN_SUCCESS', accessToken: accountToken(account) });
  };
  const user = (id: string) => ({ ...serverUserBase, id, detailsCompleted: true, certificationStatus: 'APPROVED' });
  server.use(
    http.post('*/api/auth/review/login', async () => {
      state.reviewCalls += 1;
      await review.promise;
      return signIn(reviewAs);
    }),
    http.get('*/api/auth/apple/nonce', () => ok('nonce')),
    http.post('*/api/auth/apple/login', async () => {
      await apple.promise;
      if (appleNewMember) return ok({ status: 'SIGNUP_REQUIRED', signupToken: 'signup-b', expiresIn: 600 });
      return signIn('b');
    }),
    http.get('*/api/auth/status', async ({ request }) => {
      const account = accountOf(request.headers.get('Authorization'));
      if (account === 'a') {
        state.statusAsA += 1;
        await statusA.promise;
        if (failStatusA) return fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류');
      }
      if (account && state.alive.has(account)) return ok({ authenticated: true, user: user(`user-${account}`) });
      return ok({ authenticated: false, user: null });
    }),
    http.post('*/api/auth/refresh', () =>
      state.jar && state.alive.has(state.jar) ? ok({ accessToken: accountToken(state.jar) }) : fail(401, 'UNAUTHORIZED', '다시 로그인해 주세요.'),
    ),
    http.post('*/api/auth/logout', async ({ request }) => {
      if (new URL(request.url).searchParams.get('scope') === 'token') {
        await tokenLogout.promise;
        const account = accountOf(request.headers.get('Authorization'));
        if (account) {
          state.alive.delete(account);
          state.tokenLogouts.push(account);
        }
        return ok(null);
      }
      state.cookieLogouts += 1;
      if (state.jar) state.alive.delete(state.jar);
      state.jar = null;
      return ok(null);
    }),
  );
  const hold = (set: (next: ReturnType<typeof gate>) => void) => {
    const next = gate();
    set(next);
    return next.open;
  };
  return {
    state,
    releaseReview: review.open,
    // 다음 요청을 풀어 줄 때까지 붙잡는다. 돌려받은 함수로 푼다.
    holdApple: () => hold((next) => (apple = next)),
    holdStatusA: () => hold((next) => (statusA = next)),
    holdTokenLogout: () => hold((next) => (tokenLogout = next)),
  };
}
