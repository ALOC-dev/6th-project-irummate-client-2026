import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { appleSignIn } from '@shared/platform';
import { accountToken, twoAccountServer } from '@test/msw/twoAccounts';

import { AuthProvider } from '../model/AuthContext';
import { authClientBindings } from '../model/clientBindings';
import { sessionCleanupMark } from '../model/sessionCleanupMark';
import { consumeSessionResetNotice } from '../model/sessionResetNotice';
import { signupTokenStorage } from '../model/signupToken';
import { tokenStorage } from '../model/tokenStorage';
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

type View = Awaited<ReturnType<typeof setup>>;

const credentials = { email: 'irummate.review.a', password: 'test-password' };

// 심사용 로그인을 보내고 서버에 닿을 때까지 기다린다. 돌려받은 pending은 그 로그인의 결과다(async 함수가 Promise를 그대로 돌려주면 그것까지 기다리므로 감싼다).
async function sendReview(result: View['result'], state: { reviewCalls: number }) {
  let pending: Promise<unknown> = Promise.resolve();
  act(() => {
    pending = result.current.review.login(credentials);
  });
  await waitFor(() => expect(state.reviewCalls).toBe(1));
  return { pending };
}

afterEach(() => {
  vi.restoreAllMocks();
  signupTokenStorage.clear();
  sessionCleanupMark.clear();
  consumeSessionResetNotice();
});

describe('심사용 로그인 지연과 다른 로그인의 충돌', () => {
  it('Apple 로그인(B)이 끝난 뒤 심사용 응답(A)이 오면 A로 바뀌지 않고, 비로그인으로 두고 A 세션만 끊는다', async () => {
    const { state, releaseReview } = twoAccountServer();
    const { result } = await setup();
    const { pending } = await sendReview(result, state);
    await act(() => result.current.apple.login());
    expect(result.current.session.user?.id).toBe('user-b');

    releaseReview();
    await act(() => pending);

    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(result.current.session.status).toBe('anonymous');
    expect(state.statusAsA).toBe(0);
    expect(state.cookieLogouts).toBe(0);
    expect(consumeSessionResetNotice()).toBe(true);
    expect(sessionCleanupMark.isSet()).toBe(false);
    expect(result.current.review.isLoggingIn).toBe(false);
    expect(result.current.review.error).toBeNull();
  });

  it('A 세션을 끊는 요청이 멈춰도 바로 비로그인으로 둔다. 끊기 전까지 앱 시작 정리 표시를 남긴다', async () => {
    const { state, releaseReview, holdTokenLogout } = twoAccountServer();
    const releaseLogout = holdTokenLogout();
    const { result } = await setup();
    const { pending } = await sendReview(result, state);
    await act(() => result.current.apple.login());

    releaseReview();
    await act(() => pending);

    await waitFor(() => expect(result.current.session.status).toBe('anonymous'));
    expect(tokenStorage.get()).toBeNull();
    expect(sessionCleanupMark.isSet()).toBe(true);
    releaseLogout();
    await waitFor(() => expect(sessionCleanupMark.isSet()).toBe(false));
  });

  it('심사용 응답(A)이 먼저 오고 Apple 응답(B)이 나중에 오면 B 로그인을 그대로 두고 A 세션만 끊는다', async () => {
    const { state, releaseReview, holdApple } = twoAccountServer();
    const releaseApple = holdApple();
    const { result } = await setup();
    const { pending: review } = await sendReview(result, state);
    let apple: Promise<unknown> = Promise.resolve();
    act(() => {
      apple = result.current.apple.login();
    });
    releaseReview();
    await act(() => review);
    releaseApple();
    await act(() => apple);

    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(result.current.session.user?.id).toBe('user-b');
    expect(state.jar).toBe('b');
    expect(state.statusAsA).toBe(0);
  });

  it('늦게 온 응답이 지금 사용자와 같은 계정이면 그대로 둔다', async () => {
    const { state, releaseReview } = twoAccountServer({ reviewAs: 'b' });
    const { result } = await setup();
    const { pending } = await sendReview(result, state);
    await act(() => result.current.apple.login());

    releaseReview();
    await act(() => pending);

    expect(result.current.session.user?.id).toBe('user-b');
    expect(state.tokenLogouts).toEqual([]);
    expect(consumeSessionResetNotice()).toBe(false);
  });

  it('Apple 신규 회원의 가입 중에 심사용 응답이 와도 임시 가입 토큰을 지우지 않는다', async () => {
    const { state, releaseReview } = twoAccountServer({ appleNewMember: true });
    const { result } = await setup();
    const { pending } = await sendReview(result, state);
    await act(async () => {
      expect(await result.current.apple.login()).toEqual({ status: 'signup' });
    });

    releaseReview();
    await act(() => pending);

    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(signupTokenStorage.get()).toBe('signup-b');
    expect(result.current.session.status).toBe('anonymous');
    expect(state.statusAsA).toBe(0);
    expect(consumeSessionResetNotice()).toBe(false);
  });
});

describe('심사용 로그인: 사용자 확인 중 요청 취소', () => {
  // 심사용 응답(A)은 바로 오고 A의 사용자 확인이 붙잡힌 상태에서 요청을 취소한다.
  async function cancelDuringStatus(options: { failStatusA?: boolean } = {}) {
    const server = twoAccountServer(options);
    const releaseStatus = server.holdStatusA();
    const view = await setup();
    const { pending } = await sendReview(view.result, server.state);
    server.releaseReview();
    await waitFor(() => expect(server.state.statusAsA).toBe(1));
    act(() => view.result.current.review.abandon());
    return { ...server, ...view, pending, releaseStatus };
  }

  it('취소하면 로그인하지 않고, A의 토큰을 지우고 A 세션을 끊는다', async () => {
    const { result, state, pending, releaseStatus } = await cancelDuringStatus();
    releaseStatus();
    await act(() => pending);

    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(result.current.session.status).toBe('anonymous');
    expect(tokenStorage.get()).toBeNull();
    expect(consumeSessionResetNotice()).toBe(false);
  });

  it('취소 뒤 Apple(B)로 로그인하고 A의 사용자 확인이 늦게 성공해도 B를 그대로 둔다', async () => {
    const { result, state, pending, releaseStatus } = await cancelDuringStatus();
    await act(() => result.current.apple.login());
    releaseStatus();
    await act(() => pending);

    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(result.current.session.user?.id).toBe('user-b');
    expect(tokenStorage.get()).toBe(accountToken('b'));
    expect(state.jar).toBe('b');
  });

  it('취소 뒤 Apple(B)로 로그인하고 A의 사용자 확인이 늦게 실패해도 B의 토큰과 로그인을 지우지 않는다', async () => {
    const { result, state, pending, releaseStatus } = await cancelDuringStatus({ failStatusA: true });
    await act(() => result.current.apple.login());
    releaseStatus();
    await act(() => pending);

    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(result.current.session.user?.id).toBe('user-b');
    expect(tokenStorage.get()).toBe(accountToken('b'));
    expect(result.current.review.error).toBeNull();
  });
});
