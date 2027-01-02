import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { appleSignIn } from '@shared/platform';
import { twoAccountServer } from '@test/msw/twoAccounts';

import { AuthProvider } from '../model/AuthContext';
import { authClientBindings } from '../model/clientBindings';
import { consumeSessionResetNotice } from '../model/sessionResetNotice';
import { signupTokenStorage } from '../model/signupToken';
import { useAppleLogin } from './useAppleLogin';
import { useReviewLogin } from './useReviewLogin';
import { useSession } from './useSession';

// 늦게 온 심사용 로그인 응답과 다른 로그인의 충돌(ADR 0030).

async function setup() {
  registerAuthHandlers(authClientBindings);
  vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential: { identityToken: 'id', authorizationCode: 'code' } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  const view = renderHook(() => ({ session: useSession(), review: useReviewLogin(), apple: useAppleLogin() }), { wrapper });
  await waitFor(() => expect(view.result.current.session.status).toBe('anonymous'));
  return view;
}

const credentials = { email: 'irummate.review.a', password: 'test-password' };

afterEach(() => {
  vi.restoreAllMocks();
  signupTokenStorage.clear();
  consumeSessionResetNotice();
});

describe('심사용 로그인 지연과 다른 로그인의 충돌', () => {
  it('Apple 로그인(B)이 끝난 뒤 심사용 응답(A)이 오면 A로 바뀌지 않고, 쿠키를 정리해 비로그인으로 둔다', async () => {
    const { state, releaseReview } = twoAccountServer();
    const { result } = await setup();

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.review.login(credentials);
    });
    // 심사용 요청이 서버에 닿은 뒤(응답 대기 중) 다른 로그인을 시작한다.
    await waitFor(() => expect(state.reviewCalls).toBe(1));
    await act(() => result.current.apple.login());
    expect(result.current.session.user?.id).toBe('user-b');

    releaseReview();
    await act(() => pending);

    await waitFor(() => expect(result.current.session.status).toBe('anonymous'));
    expect(state.statusAsA).toBe(0);
    expect(state.logoutCalls).toBe(1);
    expect(state.jar).toBeNull();
    expect(consumeSessionResetNotice()).toBe(true);
    expect(result.current.review.isLoggingIn).toBe(false);
    expect(result.current.review.error).toBeNull();
  });

  it('심사용 응답(A)이 먼저 오고 Apple 응답(B)이 나중에 오면 B 로그인을 그대로 둔다', async () => {
    const { state, releaseReview, holdApple } = twoAccountServer();
    const releaseApple = holdApple();
    const { result } = await setup();

    let review: Promise<unknown> = Promise.resolve();
    let apple: Promise<unknown> = Promise.resolve();
    act(() => {
      review = result.current.review.login(credentials);
    });
    await waitFor(() => expect(state.reviewCalls).toBe(1));
    act(() => {
      apple = result.current.apple.login();
    });
    releaseReview();
    await act(() => review);
    releaseApple();
    await act(() => apple);

    await waitFor(() => expect(result.current.session.user?.id).toBe('user-b'));
    expect(state.logoutCalls).toBe(0);
    expect(state.jar).toBe('b');
    expect(state.statusAsA).toBe(0);
  });

  it('Apple 신규 회원의 가입 중에 심사용 응답이 와도 임시 가입 토큰을 지우지 않는다', async () => {
    const { state, releaseReview } = twoAccountServer({ appleNewMember: true });
    const { result } = await setup();

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = result.current.review.login(credentials);
    });
    // 심사용 요청이 서버에 닿은 뒤(응답 대기 중) 다른 로그인을 시작한다.
    await waitFor(() => expect(state.reviewCalls).toBe(1));
    await act(async () => {
      expect(await result.current.apple.login()).toEqual({ status: 'signup' });
    });

    releaseReview();
    await act(() => pending);

    await waitFor(() => expect(state.logoutCalls).toBe(1));
    expect(signupTokenStorage.get()).toBe('signup-b');
    expect(result.current.session.status).toBe('anonymous');
    expect(state.statusAsA).toBe(0);
    expect(consumeSessionResetNotice()).toBe(false);
  });
});
