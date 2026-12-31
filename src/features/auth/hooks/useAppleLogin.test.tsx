import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { appleSignIn } from '@shared/platform';
import { ok } from '@test/msw/handlers/envelope';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { AGE_CONFIRMATION, AgeConfirmationRequiredError } from '../model/ageConfirmation';
import { AuthProvider } from '../model/AuthContext';
import { authClientBindings } from '../model/clientBindings';
import { tokenStorage } from '../model/tokenStorage';
import { useAppleLogin } from './useAppleLogin';
import { useSession } from './useSession';

const credential = { identityToken: 'id-token', authorizationCode: 'auth-code' };

afterEach(() => {
  vi.restoreAllMocks();
});

async function setup() {
  registerAuthHandlers(authClientBindings);
  setSessionScenario({ session: 'anonymous' });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  const view = renderHook(() => ({ session: useSession(), apple: useAppleLogin() }), { wrapper });
  await waitFor(() => expect(view.result.current.session.status).toBe('anonymous'));
  return view;
}

describe('useAppleLogin', () => {
  it('서버 nonce로 Apple 로그인 창을 열고, 받은 값으로 서버에 로그인해 로그인 상태가 된다', async () => {
    const authorize = vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { result } = await setup();

    let outcome: Awaited<ReturnType<typeof result.current.apple.login>> | undefined;
    await act(async () => {
      outcome = await result.current.apple.login(AGE_CONFIRMATION);
    });

    // MSW는 nonce가 마지막으로 준 값과 다르면 401을 주므로, 로그인 성공이 같은 nonce를 보냈다는 뜻이다.
    expect(authorize).toHaveBeenCalledWith(expect.stringMatching(/^msw-apple-nonce-/));
    expect(outcome?.status).toBe('success');
    expect(result.current.session.status).toBe('authenticated');
    expect(result.current.apple.isLoggingIn).toBe(false);
  });

  it('만 14세 확인 없이 부르면 Apple 로그인 창을 열지 않고 거부한다', async () => {
    const authorize = vi.spyOn(appleSignIn, 'authorize');
    const { result } = await setup();

    await act(async () => {
      await expect(result.current.apple.login()).rejects.toBeInstanceOf(AgeConfirmationRequiredError);
    });

    expect(authorize).not.toHaveBeenCalled();
    expect(result.current.apple.isLoggingIn).toBe(false);
  });

  it('Apple 로그인 창을 닫으면 서버에 로그인하지 않고 cancelled', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'cancelled' });
    const loginRequest = vi.fn();
    server.use(
      http.post('*/api/auth/apple/login', () => {
        loginRequest();
        return ok(null);
      }),
    );
    const { result } = await setup();

    await act(async () => {
      await expect(result.current.apple.login(AGE_CONFIRMATION)).resolves.toEqual({ status: 'cancelled' });
    });

    expect(loginRequest).not.toHaveBeenCalled();
    expect(result.current.session.status).toBe('anonymous');
    expect(tokenStorage.get()).toBeNull();
  });

  it('Apple 로그인 창이 실패하면 오류를 던지고 비로그인으로 남는다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockRejectedValue(new Error('AuthorizationError error 1000.'));
    const { result } = await setup();

    await act(async () => {
      await expect(result.current.apple.login(AGE_CONFIRMATION)).rejects.toThrow();
    });

    expect(result.current.session.status).toBe('anonymous');
    expect(result.current.apple.isLoggingIn).toBe(false);
  });

  it('서버가 거절하면(nonce 불일치) 오류를 던진다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    // 다른 nonce를 주는 서버: 로그인 요청의 nonce가 맞지 않아 401이 된다.
    server.use(http.get('*/api/auth/apple/nonce', () => ok('stale-nonce')));
    const { result } = await setup();

    await act(async () => {
      await expect(result.current.apple.login(AGE_CONFIRMATION)).rejects.toThrow();
    });

    expect(result.current.session.status).toBe('anonymous');
  });

  it('로그인 중에 다시 눌러도 Apple 로그인 창은 한 번만 연다', async () => {
    let finish: (value: Awaited<ReturnType<typeof appleSignIn.authorize>>) => void = () => undefined;
    const authorize = vi
      .spyOn(appleSignIn, 'authorize')
      .mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = await setup();

    let first: Promise<unknown> = Promise.resolve();
    await act(async () => {
      first = result.current.apple.login(AGE_CONFIRMATION);
      await expect(result.current.apple.login(AGE_CONFIRMATION)).resolves.toEqual({ status: 'cancelled' });
    });
    await waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
    expect(result.current.apple.isLoggingIn).toBe(true);

    await act(async () => {
      finish({ status: 'cancelled' });
      await first;
    });
    expect(authorize).toHaveBeenCalledTimes(1);
  });
});
