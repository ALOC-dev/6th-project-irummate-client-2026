import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { env } from '@shared/config/env';
import { externalBrowser, runtime, webAuth } from '@shared/platform';

import { kakaoOAuthState, tryClaimKakaoCallback } from '../model/kakaoOAuthState';
import { buildKakaoAuthorizeUrl, useKakaoLogin } from './useKakaoLogin';

const REDIRECT_URI = 'https://test.example.com/oauth/kakao/callback';
const originalRedirectUri = env.kakaoRedirectUri;

beforeEach(() => {
  // 로컬 .env와 상관없이 같은 redirect URI로 시험한다.
  Object.assign(env, { kakaoRedirectUri: REDIRECT_URI });
});

afterEach(() => {
  Object.assign(env, { kakaoRedirectUri: originalRedirectUri });
  vi.restoreAllMocks();
});

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter initialEntries={[paths.login]}>{children}</MemoryRouter>;
}

function renderLogin(redirect = vi.fn()) {
  const view = renderHook(() => ({ kakao: useKakaoLogin({ redirect }), location: useLocation() }), { wrapper });
  return { ...view, redirect };
}

function mockPlatform(platform: 'ios' | 'android') {
  vi.spyOn(runtime, 'isNative').mockReturnValue(true);
  vi.spyOn(runtime, 'platform').mockReturnValue(platform);
}

describe('buildKakaoAuthorizeUrl', () => {
  it('카카오 인증 주소에 코드 방식과 state를 붙이고, prompt는 기본으로 붙이지 않는다', () => {
    const url = new URL(buildKakaoAuthorizeUrl('state-123'));
    expect(`${url.origin}${url.pathname}`).toBe('https://kauth.kakao.com/oauth/authorize');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('state')).toBe('state-123');
    expect(url.searchParams.get('redirect_uri')).toBe(REDIRECT_URI);
    expect(url.searchParams.has('client_id')).toBe(true);
    expect(url.searchParams.has('prompt')).toBe(false);
  });

  it('prompt=login을 붙일 수 있다', () => {
    expect(new URL(buildKakaoAuthorizeUrl('s', { prompt: 'login' })).searchParams.get('prompt')).toBe('login');
  });
});

describe('useKakaoLogin: 웹', () => {
  it('state를 저장하고 현재 창을 카카오 인증 주소로 옮긴다', async () => {
    const start = vi.spyOn(webAuth, 'start');
    const { result, redirect } = renderLogin();

    await act(() => result.current.kakao.login());

    expect(start).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledTimes(1);
    const url = new URL(redirect.mock.calls[0]?.[0] as string);
    expect(url.hostname).toBe('kauth.kakao.com');
    expect(url.searchParams.has('prompt')).toBe(false);
    expect(kakaoOAuthState.consume(url.searchParams.get('state'))).toBe(true);
    // 웹은 페이지를 떠나므로 진행 중 표시를 유지한다.
    expect(result.current.kakao.isStarting).toBe(true);
  });
});

describe('useKakaoLogin: Android', () => {
  it('state를 저장할 수 없으면 브라우저를 열지 않고 다시 시도할 수 있다', async () => {
    mockPlatform('android');
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue();
    const { result } = renderLogin();
    vi.stubGlobal('sessionStorage', {
      setItem() {
        throw new Error('storage unavailable');
      },
    });
    try {
      await act(async () => {
        await expect(result.current.kakao.login()).rejects.toThrow('storage unavailable');
      });
    } finally {
      vi.unstubAllGlobals();
    }
    expect(open).not.toHaveBeenCalled();
    expect(result.current.kakao.isStarting).toBe(false);
    await act(() => result.current.kakao.login());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('prompt 없이 외부 브라우저로 열고, 화면이 남으므로 진행 중 표시를 푼다', async () => {
    mockPlatform('android');
    const start = vi.spyOn(webAuth, 'start');
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue();
    const { result, redirect } = renderLogin();

    await act(() => result.current.kakao.login());

    expect(start).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledTimes(1);
    const url = new URL(open.mock.calls[0]?.[0] as string);
    expect(url.hostname).toBe('kauth.kakao.com');
    expect(url.searchParams.has('prompt')).toBe(false);
    expect(result.current.kakao.isStarting).toBe(false);
  });

  it('외부 브라우저를 열지 못하면 오류를 던지고 진행 중 표시를 푼다', async () => {
    mockPlatform('android');
    vi.spyOn(externalBrowser, 'open').mockRejectedValue(new Error('cannot open'));
    const { result } = renderLogin();

    await act(async () => {
      await expect(result.current.kakao.login()).rejects.toThrow('cannot open');
    });

    expect(result.current.kakao.isStarting).toBe(false);
  });

});

describe('useKakaoLogin: iOS', () => {
  it('인증 창에 redirect URI의 host·path를 넘기고, 받은 콜백 주소로 콜백 화면에 간다', async () => {
    mockPlatform('ios');
    const open = vi.spyOn(externalBrowser, 'open');
    const start = vi.spyOn(webAuth, 'start').mockImplementation(async ({ url }) => {
      const state = new URL(url).searchParams.get('state') ?? '';
      return { status: 'success', url: `${REDIRECT_URI}?${new URLSearchParams({ code: 'c', state }).toString()}` };
    });
    const { result } = renderLogin();

    await act(() => result.current.kakao.login());

    expect(open).not.toHaveBeenCalled();
    const options = start.mock.calls[0]?.[0];
    expect(options?.callbackHost).toBe('test.example.com');
    expect(options?.callbackPath).toBe('/oauth/kakao/callback');
    expect(new URL(options?.url ?? '').searchParams.has('prompt')).toBe(false);
    const { pathname, search } = result.current.location;
    expect(pathname).toBe(paths.kakaoCallback);
    const params = new URLSearchParams(search);
    expect(params.get('code')).toBe('c');
    // 앱 연결로 같은 응답을 다시 받을 수 없지만 콜백 화면의 최종 검증은 가능하다.
    expect(tryClaimKakaoCallback(params)).toBe(false);
    expect(kakaoOAuthState.consume(params.get('state'))).toBe(true);
  });

  it('인증 세션보다 앱 연결이 먼저 도착하면 같은 콜백으로 두 번 이동하지 않는다', async () => {
    mockPlatform('ios');
    vi.spyOn(webAuth, 'start').mockImplementation(async ({ url }) => {
      const state = new URL(url).searchParams.get('state') ?? '';
      const params = new URLSearchParams({ state, code: 'c' });
      expect(tryClaimKakaoCallback(params)).toBe(true);
      return { status: 'success', url: `${REDIRECT_URI}?${params}` };
    });
    const { result } = renderLogin();
    await act(() => result.current.kakao.login());
    expect(result.current.location.pathname).toBe(paths.login);
    expect(result.current.kakao.isStarting).toBe(false);
  });

  it('이전 시도의 응답이 인증 세션에 도착해도 현재 state를 삭제하지 않는다', async () => {
    mockPlatform('ios');
    const start = vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'success', url: `${REDIRECT_URI}?state=old&code=old` });
    const { result } = renderLogin();
    await act(() => result.current.kakao.login());
    const state = new URL(start.mock.calls[0]?.[0].url ?? '').searchParams.get('state');
    expect(result.current.location.pathname).toBe(paths.login);
    expect(result.current.kakao.isStarting).toBe(false);
    expect(kakaoOAuthState.consume(state)).toBe(true);
  });

  it('인증 창을 닫으면 안내 없이 진행 중 표시만 푼다', async () => {
    mockPlatform('ios');
    const start = vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'cancelled' });
    const open = vi.spyOn(externalBrowser, 'open');
    const { result } = renderLogin();

    await act(() => result.current.kakao.login());

    expect(open).not.toHaveBeenCalled();
    const state = new URL(start.mock.calls[0]?.[0].url ?? '').searchParams.get('state');
    expect(kakaoOAuthState.consume(state)).toBe(false);
    expect(result.current.location.pathname).toBe(paths.login);
    expect(result.current.kakao.isStarting).toBe(false);
  });

  it('17.4 미만(미지원)은 prompt=login을 붙여 외부 브라우저로 연다', async () => {
    mockPlatform('ios');
    vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'unsupported' });
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue();
    const { result } = renderLogin();

    await act(() => result.current.kakao.login());

    expect(open).toHaveBeenCalledTimes(1);
    const url = new URL(open.mock.calls[0]?.[0] as string);
    expect(url.hostname).toBe('kauth.kakao.com');
    expect(url.searchParams.get('prompt')).toBe('login');
    expect(result.current.location.pathname).toBe(paths.login);
    expect(result.current.kakao.isStarting).toBe(false);
  });

  it('인증 창이 실패하면 오류를 던지고 진행 중 표시를 푼다', async () => {
    mockPlatform('ios');
    vi.spyOn(webAuth, 'start').mockRejectedValue(new Error('failed'));
    const { result } = renderLogin();

    await act(async () => {
      await expect(result.current.kakao.login()).rejects.toThrow('failed');
    });

    expect(result.current.location.pathname).toBe(paths.login);
    expect(result.current.kakao.isStarting).toBe(false);
  });

  it.each([
    ['다른 도메인', 'https://evil.example.com/oauth/kakao/callback?code=c&state=s'],
    ['다른 경로', 'https://test.example.com/other?code=c&state=s'],
    ['http', 'http://test.example.com/oauth/kakao/callback?code=c&state=s'],
  ])('받은 주소가 redirect URI와 다르면(%s) 콜백 화면에 가지 않고 실패한다', async (_, returnedUrl) => {
    mockPlatform('ios');
    vi.spyOn(webAuth, 'start').mockResolvedValue({ status: 'success', url: returnedUrl });
    const { result } = renderLogin();

    await act(async () => {
      await expect(result.current.kakao.login()).rejects.toThrow();
    });

    expect(result.current.location.pathname).toBe(paths.login);
    expect(result.current.kakao.isStarting).toBe(false);
  });
});
