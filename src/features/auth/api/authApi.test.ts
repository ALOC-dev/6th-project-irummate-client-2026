import { http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { apiClient, AppError, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail, ok } from '@test/msw/handlers/envelope';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { authClientBindings } from '../model/clientBindings';
import { getOnboardingStage } from '../model/onboardingStage';
import { AGE_CONFIRMATION } from '../model/ageConfirmation';
import { tokenStorage } from '../model/tokenStorage';
import { appleLogin, appleNonce, confirmAge, fetchAuthStatus, fetchRequiredConsentsAgreed, kakaoCallback, logout, reviewLogin, signup } from './authApi';

describe('authApi', () => {
  it('logout: 재발급 쿠키를 함께 보내 서버가 그 세션을 끊게 한다', async () => {
    const post = vi.spyOn(apiClient, 'post');

    await logout();

    expect(post).toHaveBeenCalledWith('/api/auth/logout', undefined, { withCredentials: true });
  });

  it('kakaoCallback: 코드만 보내고 기존 회원이면 접근 토큰을 돌려준다(저장은 하지 않음)', async () => {
    let sent: Record<string, string> = {};
    server.use(
      http.get('*/api/auth/kakao/callback', ({ request }) => {
        sent = Object.fromEntries(new URL(request.url).searchParams);
        return ok({ status: 'LOGIN_SUCCESS', accessToken: mswAccessToken });
      }),
    );

    await expect(kakaoCallback('auth-code')).resolves.toEqual({ status: 'loggedIn', accessToken: mswAccessToken });
    expect(sent).toEqual({ code: 'auth-code' });
    expect(tokenStorage.get()).toBeNull();
  });

  it('kakaoCallback: 응답에 토큰이 없으면 서버 오류', async () => {
    server.use(http.get('*/api/auth/kakao/callback', () => ok(null)));

    await expect(kakaoCallback('auth-code')).rejects.toMatchObject({ kind: 'server' } satisfies Partial<AppError>);
  });

  it('appleNonce: 서버가 준 nonce를 돌려준다', async () => {
    server.use(http.get('*/api/auth/apple/nonce', () => ok('server-nonce')));

    await expect(appleNonce()).resolves.toBe('server-nonce');
  });

  it('appleNonce: 응답이 비어 있으면 서버 오류', async () => {
    server.use(http.get('*/api/auth/apple/nonce', () => ok(null)));

    await expect(appleNonce()).rejects.toMatchObject({ kind: 'server' } satisfies Partial<AppError>);
  });

  it('appleLogin: 토큰·코드·nonce만 보내고 기존 회원이면 접근 토큰을 돌려준다(저장은 하지 않음)', async () => {
    let sentBody: unknown = null;
    server.use(
      http.post('*/api/auth/apple/login', async ({ request }) => {
        sentBody = await request.json();
        return ok({ accessToken: mswAccessToken });
      }),
    );

    const request = { identityToken: 'id-token', authorizationCode: 'auth-code', nonce: 'server-nonce' };
    await expect(appleLogin(request)).resolves.toEqual({ status: 'loggedIn', accessToken: mswAccessToken });
    expect(sentBody).toEqual(request);
    expect(tokenStorage.get()).toBeNull();
  });

  // 공개 클라이언트는 401이어도 재발급·로그아웃을 하지 않고 오류를 그대로 던진다(화면이 앱 오류로 바꿔 안내함).
  it('appleLogin: 서버가 거절하면(nonce·토큰 불일치 401) 오류를 던진다', async () => {
    server.use(http.post('*/api/auth/apple/login', () => fail(401, 'UNAUTHORIZED', 'Apple nonce가 일치하지 않습니다.')));

    await expect(
      appleLogin({ identityToken: 'id-token', authorizationCode: 'auth-code', nonce: 'server-nonce' }),
    ).rejects.toMatchObject({ response: { status: 401 } });
  });

  it('reviewLogin: 아이디와 비밀번호를 보내고 접근 토큰을 돌려준다(재발급 쿠키를 받는 공개 요청)', async () => {
    let sentBody: unknown = null;
    let withCookie = false;
    server.use(
      http.post('*/api/auth/review/login', async ({ request }) => {
        sentBody = await request.json();
        withCookie = request.credentials === 'include';
        return ok({ status: 'LOGIN_SUCCESS', accessToken: mswAccessToken });
      }),
    );
    const request = { email: 'irummate.review.c@irummate.com', password: 'test-password' };

    await expect(reviewLogin(request)).resolves.toBe(mswAccessToken);
    expect(sentBody).toEqual(request);
    expect(withCookie).toBe(true);
    expect(tokenStorage.get()).toBeNull();
  });

  it('kakaoCallback: 신규 회원이면 임시 가입 토큰과 만료 시간을 돌려준다', async () => {
    server.use(http.get('*/api/auth/kakao/callback', () => ok({ status: 'SIGNUP_REQUIRED', signupToken: 'signup-1', expiresIn: 300 })));

    await expect(kakaoCallback('auth-code')).resolves.toEqual({ status: 'signupRequired', signupToken: 'signup-1', expiresIn: 300 });
    expect(tokenStorage.get()).toBeNull();
  });

  it('appleLogin: 신규 회원이면 임시 가입 토큰을 돌려준다', async () => {
    server.use(http.post('*/api/auth/apple/login', () => ok({ status: 'SIGNUP_REQUIRED', signupToken: 'signup-2', expiresIn: 600 })));

    await expect(appleLogin({ identityToken: 'id-token', authorizationCode: 'auth-code', nonce: 'n' })).resolves.toEqual({
      status: 'signupRequired',
      signupToken: 'signup-2',
      expiresIn: 600,
    });
  });

  it('signup: 가입 토큰·만 14세 확인·필수 동의를 보내고 접근 토큰을 돌려준다(재발급 쿠키를 받는 공개 요청)', async () => {
    let sentBody: unknown = null;
    let withCookie = false;
    server.use(
      http.post('*/api/auth/signup', async ({ request }) => {
        sentBody = await request.json();
        withCookie = request.credentials === 'include';
        return ok({ accessToken: mswAccessToken });
      }),
    );
    const request = {
      signupToken: 'signup-1',
      ...AGE_CONFIRMATION,
      termsOfService: { agreed: true, documentVersion: '2.0' },
      profileCollection: { agreed: true, documentVersion: '2.0' },
    };

    await expect(signup(request)).resolves.toBe(mswAccessToken);
    expect(sentBody).toEqual(request);
    expect(withCookie).toBe(true);
    expect(tokenStorage.get()).toBeNull();
  });

  it('confirmAge: 만 14세 확인과 문서 버전을 보낸다', async () => {
    let sentBody: unknown = null;
    server.use(
      http.put('*/api/users/me/age-confirmation', async ({ request }) => {
        sentBody = await request.json();
        return new Response(null, { status: 204 });
      }),
    );

    await confirmAge(AGE_CONFIRMATION);
    expect(sentBody).toEqual({ ageConfirmed: true, ageDocumentVersion: '1.0' });
  });

  it('fetchAuthStatus: 서버가 비로그인(authenticated: false)이라고 하면 null', async () => {
    registerAuthHandlers(authClientBindings);
    tokenStorage.set(mswAccessToken);
    setSessionScenario({ session: 'anonymous' });

    await expect(fetchAuthStatus()).resolves.toBeNull();
  });

  it('fetchAuthStatus: 로그인 상태면 판정용 사용자를 돌려준다', async () => {
    registerAuthHandlers(authClientBindings);
    tokenStorage.set(mswAccessToken);
    setSessionScenario({ session: 'pending' });

    await expect(fetchAuthStatus()).resolves.toMatchObject({ role: 'USER', certificationStatus: 'PENDING' });
  });

  it('fetchAuthStatus: 관리자 시나리오는 역할이 ADMIN이라 관리자 단계로 판정된다', async () => {
    registerAuthHandlers(authClientBindings);
    tokenStorage.set(mswAccessToken);
    setSessionScenario({ session: 'admin' });

    const user = await fetchAuthStatus();
    expect(user).toMatchObject({ role: 'ADMIN', status: 'ACTIVE' });
    expect(getOnboardingStage(user, { introCompleted: false, certificationSkipped: false })).toBe('admin');
  });

  it('fetchRequiredConsentsAgreed: 약관 단계 사용자는 미동의', async () => {
    registerAuthHandlers(authClientBindings);
    tokenStorage.set(mswAccessToken);
    setSessionScenario({ session: 'onboarding', stage: 'terms' });

    await expect(fetchRequiredConsentsAgreed()).resolves.toBe(false);
  });

  it('fetchRequiredConsentsAgreed: 필수 동의를 낸 사용자는 동의', async () => {
    registerAuthHandlers(authClientBindings);
    tokenStorage.set(mswAccessToken);
    setSessionScenario({ session: 'onboarding', stage: 'intro' });

    await expect(fetchRequiredConsentsAgreed()).resolves.toBe(true);
  });
});
