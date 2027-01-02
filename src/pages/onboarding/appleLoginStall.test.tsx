import { act, screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { appleSignIn, type AppleSignInResult } from '@shared/platform';
import { server } from '@test/msw/server';

import { openLogin, setupReleaseBuild, slow } from '@test/reviewLogin';

// Apple 로그인 서버 응답이 늦을 때의 요청 취소(ADR 0030). Apple 로그인 창이 열려 있는 시간은 세지 않는다.
const recovery = vi.hoisted(() => ({ ms: 200 }));
vi.mock('./loginRecovery', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./loginRecovery')>();
  return {
    ...actual,
    get LOGIN_RECOVERY_MS() {
      return recovery.ms;
    },
  };
});

setupReleaseBuild();

const STALLED = '응답이 늦어지고 있어요. 계속 기다리거나 요청을 취소하고 다시 시도해 주세요';
const credential = { identityToken: 'id-token', authorizationCode: 'auth-code' };

// 첫 Apple 서버 로그인만 풀어 줄 때까지 붙잡는다. 다음 요청부터는 기본 처리로 넘긴다.
function holdFirstAppleLogin() {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const calls = { count: 0 };
  server.use(
    http.post('*/api/auth/apple/login', async () => {
      calls.count += 1;
      if (calls.count > 1) return undefined;
      await gate;
      return undefined;
    }),
  );
  return { calls, release };
}

describe('Apple 로그인: 서버 응답이 늦을 때', () => {
  it('20초가 지나면 안내와 요청 취소를 보이고, 취소하면 Apple 버튼과 심사용 링크가 다시 켜져 다시 로그인할 수 있다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { calls } = holdFirstAppleLogin();
    const { user, router } = await openLogin({ platform: 'ios' });

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    expect(await screen.findByText(STALLED, {}, slow)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '심사용 계정 로그인' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '요청 취소' }));
    expect(screen.queryByText(STALLED)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '심사용 계정 로그인' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await waitFor(() => expect(router.state.location.pathname).not.toBe(paths.login), slow);
    expect(calls.count).toBe(2);
  });

  it('nonce 응답이 늦어도 안내와 요청 취소를 보이고, 취소하면 Apple 로그인 창을 열지 않는다', async () => {
    const authorize = vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    let releaseNonce: () => void = () => undefined;
    const nonceGate = new Promise<void>((resolve) => {
      releaseNonce = resolve;
    });
    server.use(
      http.get('*/api/auth/apple/nonce', async () => {
        await nonceGate;
        return undefined;
      }),
    );
    const { user, router } = await openLogin({ platform: 'ios' });

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await user.click(await screen.findByRole('button', { name: '요청 취소' }, slow));
    expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeEnabled();
    releaseNonce();
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(authorize).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('Apple 로그인 창이 오래 열려 있는 동안에는 안내하지 않는다', async () => {
    let finish: (result: AppleSignInResult) => void = () => undefined;
    vi.spyOn(appleSignIn, 'authorize').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { user } = await openLogin({ platform: 'ios' });

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await new Promise((resolve) => setTimeout(resolve, recovery.ms * 2));

    expect(screen.queryByText(STALLED)).not.toBeInTheDocument();
    act(() => finish({ status: 'cancelled' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeEnabled());
  });

  it('취소한 Apple 요청이 늦게 성공해도 로그인하지 않는다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { release } = holdFirstAppleLogin();
    const { user, router } = await openLogin({ platform: 'ios' });

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await user.click(await screen.findByRole('button', { name: '요청 취소' }, slow));
    release();
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(router.state.location.pathname).toBe(paths.login);
  });
});
