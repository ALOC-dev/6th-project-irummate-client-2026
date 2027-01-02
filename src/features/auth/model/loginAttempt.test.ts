import { describe, expect, it } from 'vitest';

import { createAuthOperationCoordinator, StaleLoginError } from './authOperationCoordinator';

// 로그인 시도와 섞인 재발급 쿠키 정리(ADR 0030). 순서: 시도 시작 → 응답 도착(accept) → 로그인 완료 → 끝(finish).
function createHarness({ currentUserToken = '', cleanupWaitMs = 20_000 } = {}) {
  const log: string[] = [];
  let revoke: () => void = () => undefined;
  const coordinator = createAuthOperationCoordinator<{ id: string }>({
    commitAuthenticated: (user) => log.push(`authenticated:${user?.id ?? 'none'}`),
    commitTokenRefreshed: () => {},
    commitUnauthenticated: () => log.push('unauthenticated'),
    revokeSession: () => {
      log.push('revoke');
      return new Promise<void>((resolve) => {
        revoke = resolve;
      });
    },
    commitSessionRevoked: () => log.push('revoked'),
    isCurrentUserToken: (token) => token === currentUserToken,
    cleanupWaitMs,
    loadCurrentUser: () => Promise.resolve({ id: 'b' }),
    removeAccessToken: () => log.push('remove-token'),
    setAccessToken: (token) => log.push(`set-token:${token}`),
  });
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { coordinator, log, flush, finishRevoke: () => revoke() };
}

describe('로그인 시도', () => {
  it('무효가 된 시도의 토큰으로는 로그인하지 못한다. 세션·토큰을 건드리지 않는다', async () => {
    const { coordinator, log } = createHarness();
    const old = coordinator.beginLogin();
    coordinator.beginLogin();

    await expect(coordinator.completeLogin('token-a', old)).rejects.toBeInstanceOf(StaleLoginError);
    expect(log).toEqual([]);
  });

  it('새 로그인이 끝난 뒤 이전 시도의 성공 응답이 오면 서버 세션을 끊고 비로그인으로 둔다', async () => {
    const { coordinator, log, flush, finishRevoke } = createHarness();
    const review = coordinator.beginLogin();
    const apple = coordinator.beginLogin();
    expect(apple.accept()).toBe(true);
    await coordinator.completeLogin('token-b', apple);
    apple.finish();

    expect(review.accept()).toBe(false);
    review.finish();
    expect(log.slice(-1)).toEqual(['revoke']);
    finishRevoke();
    await flush();

    expect(log).toEqual(['set-token:token-b', 'authenticated:b', 'revoke', 'revoked']);
  });

  it('이전 시도의 응답이 먼저 오고 새 로그인 응답이 나중에 오면 새 로그인을 그대로 둔다(쿠키가 새것으로 덮임)', async () => {
    const { coordinator, log, flush } = createHarness();
    const review = coordinator.beginLogin();
    const apple = coordinator.beginLogin();

    expect(review.accept()).toBe(false);
    review.finish();
    expect(apple.accept()).toBe(true);
    await coordinator.completeLogin('token-b', apple);
    apple.finish();
    await flush();

    expect(log).toEqual(['set-token:token-b', 'authenticated:b']);
  });

  it('이전 시도의 응답이 온 뒤 새 시도가 실패하면 정리한다', async () => {
    const { coordinator, log, flush, finishRevoke } = createHarness();
    const review = coordinator.beginLogin();
    const apple = coordinator.beginLogin();

    review.accept();
    review.finish();
    expect(log).toEqual([]);
    apple.finish();
    finishRevoke();
    await flush();

    expect(log).toEqual(['revoke', 'revoked']);
  });

  it('요청을 취소한 뒤 성공 응답이 와도 로그인하지 않고 정리한다', async () => {
    const { coordinator, log, flush, finishRevoke } = createHarness();
    const review = coordinator.beginLogin();
    review.abandon();

    expect(review.isCurrent()).toBe(false);
    expect(review.accept()).toBe(false);
    review.finish();
    finishRevoke();
    await flush();

    expect(log).toEqual(['revoke', 'revoked']);
  });

  it('요청 취소 뒤 같은 계정으로 다시 로그인했고 이전 응답도 그 계정이면 정리하지 않는다', async () => {
    const { coordinator, log, flush } = createHarness({ currentUserToken: 'token-b-old' });
    const first = coordinator.beginLogin();
    first.abandon();
    const retry = coordinator.beginLogin();
    retry.accept('token-b');
    await coordinator.completeLogin('token-b', retry);
    retry.finish();

    expect(first.accept('token-b-old')).toBe(false);
    first.finish();
    await flush();

    expect(log).toEqual(['set-token:token-b', 'authenticated:b']);
  });

  it('정리하는 사이 새 로그인이 끝나면 그 로그인을 지우지 않는다', async () => {
    const { coordinator, log, flush, finishRevoke } = createHarness();
    const review = coordinator.beginLogin();
    review.abandon();
    review.accept();
    review.finish();

    const kakao = coordinator.beginLogin();
    kakao.accept();
    await coordinator.completeLogin('token-b', kakao);
    kakao.finish();
    finishRevoke();
    await flush();

    expect(log).toEqual(['revoke', 'set-token:token-b', 'authenticated:b']);
  });

  it('정리 중에 시작한 로그인은 정리가 끝난 뒤 요청을 보낸다(정리 응답이 새 쿠키를 지우지 않게)', async () => {
    const { coordinator, log, flush, finishRevoke } = createHarness();
    const old = coordinator.beginLogin();
    old.abandon();
    old.accept('token-a');
    old.finish();

    const next = coordinator.beginLogin();
    let sent = false;
    const waiting = next.ready().then(() => {
      sent = true;
    });
    await flush();
    expect(sent).toBe(false);

    finishRevoke();
    await waiting;
    expect(sent).toBe(true);
    expect(log).toEqual(['revoke', 'revoked']);
  });

  it('정리 요청이 끝나지 않아도 정해진 시간 뒤에는 로그인 요청을 보낸다', async () => {
    const { coordinator } = createHarness({ cleanupWaitMs: 30 });
    const old = coordinator.beginLogin();
    old.abandon();
    old.accept('token-a');
    old.finish();

    const started = Date.now();
    await coordinator.beginLogin().ready();
    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
  });

  it('정리 중이 아니면 바로 보낸다', async () => {
    const { coordinator } = createHarness({ cleanupWaitMs: 60_000 });
    await expect(coordinator.beginLogin().ready()).resolves.toBeUndefined();
  });
});
