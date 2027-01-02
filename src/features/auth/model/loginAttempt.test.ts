import { describe, expect, it } from 'vitest';

import { createAuthOperationCoordinator, StaleLoginError } from './authOperationCoordinator';

// 로그인 시도와 늦게 온 로그인 응답의 정리(ADR 0030). 순서: 시도 시작 → 응답 도착(accept) → 로그인 완료 → 끝(finish).
// log에는 세션·토큰을 바꾼 기록과 세션 끊기(revoke:토큰, 쿠키의 주인이면 :cookie)가 순서대로 남는다.
function createHarness({ currentUserToken = '' } = {}) {
  const log: string[] = [];
  const cookieReplaced = { count: 0 };
  const token = { stored: null as string | null };
  let held: Promise<{ id: string }> | null = null;
  const coordinator = createAuthOperationCoordinator<{ id: string }>({
    commitAuthenticated: (user) => log.push(`authenticated:${user?.id ?? 'none'}`),
    commitTokenRefreshed: () => {},
    commitUnauthenticated: () => log.push('unauthenticated'),
    revokeTokenSession: (accessToken, ownsCookie) => log.push(`revoke:${accessToken}${ownsCookie ? ':cookie' : ''}`),
    commitSessionRevoked: () => log.push('revoked'),
    commitCookieReplaced: () => {
      cookieReplaced.count += 1;
    },
    isCurrentUserToken: (accessToken) => accessToken === currentUserToken,
    getAccessToken: () => token.stored,
    loadCurrentUser: () => {
      const pending = held;
      held = null;
      return pending ?? Promise.resolve({ id: 'b' });
    },
    removeAccessToken: () => {
      token.stored = null;
      log.push('remove-token');
    },
    setAccessToken: (accessToken) => {
      token.stored = accessToken;
      log.push(`set-token:${accessToken}`);
    },
  });
  // 다음 사용자 확인을 붙잡는다. 돌려받은 함수로 사용자를 주거나 실패시킨다.
  const holdUser = () => {
    const control = { resolve: (_id: string) => {}, reject: (_error: Error) => {} };
    held = new Promise<{ id: string }>((done, fail) => {
      control.resolve = (id) => done({ id });
      control.reject = fail;
    });
    return control;
  };
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { coordinator, log, token, cookieReplaced, holdUser, flush };
}

describe('로그인 시도: 늦게 온 성공 응답', () => {
  it('무효가 된 시도의 토큰으로는 로그인하지 못한다. 세션·토큰을 건드리지 않는다', async () => {
    const { coordinator, log } = createHarness();
    const old = coordinator.beginLogin();
    coordinator.beginLogin();

    await expect(coordinator.completeLogin('token-a', old)).rejects.toBeInstanceOf(StaleLoginError);
    expect(log).toEqual([]);
  });

  it('새 로그인(B)이 끝난 뒤 이전 시도(A)의 성공 응답이 오면, 서버 응답을 기다리지 않고 바로 비로그인으로 두고 A 세션을 끊는다', async () => {
    const { coordinator, log } = createHarness();
    const review = coordinator.beginLogin();
    const apple = coordinator.beginLogin();
    expect(apple.accept('token-b')).toBe(true);
    await coordinator.completeLogin('token-b', apple);
    apple.finish();

    expect(review.accept('token-a')).toBe(false);
    review.finish();

    expect(log).toEqual(['set-token:token-b', 'authenticated:b', 'revoked', 'revoke:token-a:cookie']);
  });

  it('이전 시도(A)의 응답이 먼저 오고 새 로그인(B) 응답이 나중에 오면 B를 그대로 두고 A 세션만 끊는다', async () => {
    const { coordinator, log } = createHarness();
    const review = coordinator.beginLogin();
    const apple = coordinator.beginLogin();

    expect(review.accept('token-a')).toBe(false);
    review.finish();
    expect(apple.accept('token-b')).toBe(true);
    await coordinator.completeLogin('token-b', apple);
    apple.finish();

    expect(log).toEqual(['set-token:token-b', 'authenticated:b', 'revoke:token-a']);
  });

  it('이전 시도의 응답이 온 뒤 새 시도가 응답 없이 끝나면 쿠키의 주인인 이전 세션을 정리한다', () => {
    const { coordinator, log } = createHarness();
    const review = coordinator.beginLogin();
    const apple = coordinator.beginLogin();

    review.accept('token-a');
    review.finish();
    expect(log).toEqual([]);
    apple.finish();

    expect(log).toEqual(['revoked', 'revoke:token-a:cookie']);
  });

  it('요청을 취소한 뒤 성공 응답이 와도 로그인하지 않고 정리한다', () => {
    const { coordinator, log } = createHarness();
    const review = coordinator.beginLogin();
    review.abandon();

    expect(review.isCurrent()).toBe(false);
    expect(review.accept('token-a')).toBe(false);
    review.finish();

    expect(log).toEqual(['revoked', 'revoke:token-a:cookie']);
  });

  it('요청 취소 뒤 같은 계정으로 다시 로그인했고 늦은 응답(쿠키의 주인)도 그 계정이면 정리하지 않는다', async () => {
    const { coordinator, log } = createHarness({ currentUserToken: 'token-b-old' });
    const first = coordinator.beginLogin();
    first.abandon();
    const retry = coordinator.beginLogin();
    retry.accept('token-b');
    await coordinator.completeLogin('token-b', retry);
    retry.finish();

    expect(first.accept('token-b-old')).toBe(false);
    first.finish();

    expect(log).toEqual(['set-token:token-b', 'authenticated:b']);
  });

  it('유효한 시도의 응답만 쿠키를 새로 심은 것으로 알린다(앱 시작 정리 표시를 지움)', () => {
    const { coordinator, cookieReplaced } = createHarness();
    const old = coordinator.beginLogin();
    const next = coordinator.beginLogin();

    old.accept('token-a');
    expect(cookieReplaced.count).toBe(0);
    next.accept('token-b');
    expect(cookieReplaced.count).toBe(1);
  });
});

describe('로그인 시도: 사용자 확인 중 무효가 됨', () => {
  it('사용자 확인 중에 취소하면 로그인하지 않고, 이 시도가 넣은 토큰을 지우고 세션을 정리한다', async () => {
    const { coordinator, log, token, holdUser, flush } = createHarness();
    const review = coordinator.beginLogin();
    review.accept('token-a');
    const status = holdUser();
    const login = coordinator.completeLogin('token-a', review);
    await flush();

    review.abandon();
    status.resolve('a');
    await expect(login).rejects.toBeInstanceOf(StaleLoginError);
    review.finish();

    expect(token.stored).toBeNull();
    expect(log).toEqual(['set-token:token-a', 'remove-token', 'revoked', 'revoke:token-a:cookie']);
  });

  it('취소 뒤 B로 로그인한 다음 A의 사용자 확인이 늦게 성공해도 B를 그대로 두고 A 세션만 끊는다', async () => {
    const { coordinator, log, token, holdUser, flush } = createHarness();
    const review = coordinator.beginLogin();
    review.accept('token-a');
    const status = holdUser();
    const lateA = coordinator.completeLogin('token-a', review);
    await flush();
    review.abandon();

    const apple = coordinator.beginLogin();
    apple.accept('token-b');
    await coordinator.completeLogin('token-b', apple);
    apple.finish();
    status.resolve('a');
    await expect(lateA).rejects.toBeInstanceOf(StaleLoginError);
    review.finish();

    expect(token.stored).toBe('token-b');
    expect(log).toEqual(['set-token:token-a', 'set-token:token-b', 'authenticated:b', 'revoke:token-a']);
  });

  it('취소 뒤 B로 로그인한 다음 A의 사용자 확인이 늦게 실패해도 B의 토큰과 로그인을 지우지 않는다', async () => {
    const { coordinator, log, token, holdUser, flush } = createHarness();
    const review = coordinator.beginLogin();
    review.accept('token-a');
    const status = holdUser();
    const lateA = coordinator.completeLogin('token-a', review);
    await flush();
    review.abandon();

    const apple = coordinator.beginLogin();
    apple.accept('token-b');
    await coordinator.completeLogin('token-b', apple);
    apple.finish();
    status.reject(new Error('상태 확인 실패'));
    await expect(lateA).rejects.toBeInstanceOf(StaleLoginError);

    expect(token.stored).toBe('token-b');
    expect(log).not.toContain('unauthenticated');
    expect(log).not.toContain('remove-token');
  });

  it('무효가 된 로그인이 먼저 끝나도 진행 중인 로그인의 만료 무시는 유지된다', async () => {
    const { coordinator, log, holdUser, flush } = createHarness();
    const review = coordinator.beginLogin();
    review.accept('token-a');
    const statusA = holdUser();
    const lateA = coordinator.completeLogin('token-a', review);
    await flush();

    const apple = coordinator.beginLogin();
    apple.accept('token-b');
    const statusB = holdUser();
    const loginB = coordinator.completeLogin('token-b', apple);
    statusA.resolve('a');
    await expect(lateA).rejects.toBeInstanceOf(StaleLoginError);

    coordinator.handleAuthExpired();
    expect(log).not.toContain('unauthenticated');
    statusB.resolve('b');
    await loginB;
    expect(log).toContain('authenticated:b');
  });
});

describe('재발급으로 다른 사용자의 토큰이 옴', () => {
  it('비로그인으로 두고 그 토큰의 세션을 끊는다(쿠키의 주인)', () => {
    const { coordinator, log } = createHarness();
    coordinator.handleRefreshedTokenMismatch('token-a');
    expect(log).toEqual(['revoked', 'revoke:token-a:cookie']);
  });

  it('로그인 중이면 건드리지 않는다(진행 중인 로그인의 세션일 수 있다)', async () => {
    const { coordinator, log, holdUser, flush } = createHarness();
    const apple = coordinator.beginLogin();
    apple.accept('token-b');
    const status = holdUser();
    const login = coordinator.completeLogin('token-b', apple);
    await flush();

    coordinator.handleRefreshedTokenMismatch('token-x');
    status.resolve('b');
    await login;
    expect(log).toEqual(['set-token:token-b', 'authenticated:b']);
  });
});
