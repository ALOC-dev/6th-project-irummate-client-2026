import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { env } from '@shared/config/env';
import { appleSignIn, deepLink, externalBrowser, runtime, webAuth } from '@shared/platform';
import { fail } from '@test/msw/handlers/envelope';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { fillAndSubmit, holdReviewLogin, openLogin, openSheet, setupReleaseBuild, slow } from '@test/reviewLogin';
import { screenHeading } from '@test/screenHeading';

import { paths } from '../router/paths';

const originalRedirectUri = env.kakaoRedirectUri;
let openUrl: (url: string) => void;

beforeEach(() => {
  Object.assign(env, { kakaoRedirectUri: 'https://test.example.com/oauth/kakao/callback' });
  vi.spyOn(deepLink, 'onOpen').mockImplementation((handler) => {
    openUrl = handler;
    return () => {};
  });
});

afterEach(() => {
  Object.assign(env, { kakaoRedirectUri: originalRedirectUri });
});

describe('PlatformBridge 카카오 로그인 재시도', () => {
  setupReleaseBuild();

  // 로그인 버튼이 실제로 발급한 state를 앱 연결 주소로 돌려준다.
  // 인증 창(iOS 인증 세션·Android 인증 탭)을 못 쓰는 기기의 대체 경로(앱 안 브라우저 + 앱 연결)를 시험한다.
  async function startKakao(user: Awaited<ReturnType<typeof openLogin>>['user']) {
    vi.spyOn(runtime, 'isNative').mockReturnValue(true);
    vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'unsupported' });
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue().mockClear();
    setSessionScenario({ session: 'anonymous', newMember: true });
    await user.click(screen.getByRole('button', { name: '카카오 로그인' }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1), slow);
    const state = new URL(open.mock.calls[0]?.[0] ?? '').searchParams.get('state');
    expect(state).toBeTruthy();
    return `${env.kakaoRedirectUri}?code=member&state=${state}`;
  }

  async function expectSignup() {
    await screen.findByRole('heading', { name: screenHeading('ON-02') }, slow);
  }

  it.each(['이전 응답 먼저', '최신 응답 먼저', '동일 응답 연속'])('%s 도착해도 최신 코드만 한 번 교환한다', async (order) => {
    const { user, router } = await openLogin();
    const current = await startKakao(user);
    const previous = `${env.kakaoRedirectUri}?code=old&state=old`;
    const exchange = vi.fn();
    server.use(http.get('*/api/auth/kakao/callback', ({ request }) => {
      exchange(new URL(request.url).searchParams.get('code'));
    }));
    const navigate = vi.spyOn(router, 'navigate');
    act(() => {
      openUrl(order === '이전 응답 먼저' ? previous : current);
      openUrl(order === '최신 응답 먼저' ? previous : current);
    });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('code=member'), expect.objectContaining({ replace: true }));
    await expectSignup();
    expect(exchange).toHaveBeenCalledTimes(1);
    expect(exchange).toHaveBeenCalledWith('member');
  });

  it('심사용 로그인 중 이동이 막혀도 다음 카카오 로그인은 약관까지 진행한다', async () => {
    const { calls, release } = holdReviewLogin();
    const { router, user, sheet } = await openSheet();
    await fillAndSubmit(user, sheet, 'wrong');
    await waitFor(() => expect(calls.count).toBe(1), slow);
    window.sessionStorage.setItem('irummate.kakaoOAuthState', 'first');
    const navigate = vi.spyOn(router, 'navigate');
    try {
      await act(async () => openUrl(`${env.kakaoRedirectUri}?code=first&state=first`));
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(router.state.location.pathname).toBe(paths.login);
    } finally {
      release();
    }
    await screen.findByRole('alert', {}, slow);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(router.state.location.search).toBe(''), slow);
    const next = await startKakao(user);
    navigate.mockClear();
    act(() => openUrl(next));
    expect(navigate).toHaveBeenCalledTimes(1);
    await expectSignup();
  });

  it('콜백 화면이 뜨기 전에 다른 화면으로 이동해도 재로그인할 수 있다', async () => {
    const { router, user } = await openLogin();
    const first = await startKakao(user);
    await act(async () => {
      openUrl(first);
      await router.navigate(paths.privacyPolicy);
    });
    expect(router.state.location.pathname).toBe(paths.privacyPolicy);
    await act(() => router.navigate(paths.login));
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    const next = await startKakao(user);
    expect(next).not.toBe(first);
    const navigate = vi.spyOn(router, 'navigate');
    act(() => openUrl(next));
    expect(navigate).toHaveBeenCalledTimes(1);
    await expectSignup();
  });

  it.each(['android', 'ios'] as const)('%s에서 약관 도착 후 중복 응답이 와도 가입을 취소하지 않는다', async (platform) => {
    const { user, router } = await openLogin({ platform });
    vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'unsupported' });
    const cancel = vi.fn();
    server.use(http.post('*/api/auth/signup/cancel', () => {
      cancel();
      return new HttpResponse(null, { status: 204 });
    }));
    const link = await startKakao(user);
    act(() => openUrl(link));
    await expectSignup();
    const navigate = vi.spyOn(router, 'navigate');
    await act(async () => openUrl(link));
    expect(navigate).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe(paths.signup);
    expect(cancel).not.toHaveBeenCalled();
  });

  it('Android 인증 탭의 연결 확인 시간이 지나면 안내하고, 다시 누르면 약관까지 간다', async () => {
    const { user } = await openLogin({ platform: 'android' });
    vi.spyOn(runtime, 'isNative').mockReturnValue(true);
    setSessionScenario({ session: 'anonymous', newMember: true });
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue();
    const start = vi.spyOn(webAuth, 'start')
      .mockRejectedValueOnce(Object.assign(new Error('timed out'), { code: 'VERIFICATION_TIMED_OUT' }))
      .mockImplementationOnce(async ({ url }) => {
        const state = new URL(url).searchParams.get('state') ?? '';
        return { status: 'success', url: `${env.kakaoRedirectUri}?code=member&state=${state}` };
      });
    await user.click(screen.getByRole('button', { name: '카카오 로그인' }));
    expect(await screen.findByRole('status')).toHaveTextContent('다시 시도해 주세요');
    // 대체 경로(카카오 로그인 다시 하기)로 보내지 않는다.
    expect(open).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '카카오 로그인' }));
    await expectSignup();
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('코드 교환에 실패해도 이전 응답은 버리고 새 로그인으로 가입한다', async () => {
    const { user } = await openLogin();
    const failed = vi.fn();
    server.use(http.get('*/api/auth/kakao/callback', () => {
      failed();
      return fail(400, 'BAD_REQUEST', '사용한 코드');
    }, { once: true }));
    const first = await startKakao(user);
    act(() => openUrl(first));
    await waitFor(() => expect(failed).toHaveBeenCalledOnce(), slow);
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    const next = await startKakao(user);
    act(() => {
      openUrl(first);
      openUrl(next);
    });
    await expectSignup();
  });

  it('Apple로 가입을 시작하면 그 전에 열었던 카카오 응답은 무시한다', async () => {
    const { user, router } = await openLogin({ platform: 'ios' });
    vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'unsupported' });
    const first = await startKakao(user);
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({
      status: 'success', credential: { identityToken: 'id-token', authorizationCode: 'auth-code' },
    });
    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await expectSignup();
    const navigate = vi.spyOn(router, 'navigate');
    act(() => openUrl(first));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('심사용 로그인을 시도하면 그 전에 열었던 카카오 응답은 무시한다', async () => {
    const { user, router, sheet } = await openSheet();
    window.sessionStorage.setItem('irummate.kakaoOAuthState', 'before-review');
    await fillAndSubmit(user, sheet, 'wrong');
    await screen.findByRole('alert', {}, slow);
    const navigate = vi.spyOn(router, 'navigate');
    act(() => openUrl(`${env.kakaoRedirectUri}?code=old&state=before-review`));
    expect(navigate).not.toHaveBeenCalled();
  });
});
