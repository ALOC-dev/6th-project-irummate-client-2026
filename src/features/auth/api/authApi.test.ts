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
import { appleLogin, appleNonce, fetchAuthStatus, fetchRequiredConsentsAgreed, kakaoCallback, logout } from './authApi';

describe('authApi', () => {
  it('logout: 재발급 쿠키를 함께 보내 서버가 그 세션을 끊게 한다', async () => {
    const post = vi.spyOn(apiClient, 'post');

    await logout();

    expect(post).toHaveBeenCalledWith('/api/auth/logout', undefined, { withCredentials: true });
  });

  it('kakaoCallback: 코드를 보내고 접근 토큰을 돌려준다(저장은 하지 않음)', async () => {
    let sent: Record<string, string> = {};
    server.use(
      http.get('*/api/auth/kakao/callback', ({ request }) => {
        sent = Object.fromEntries(new URL(request.url).searchParams);
        return ok({ accessToken: mswAccessToken });
      }),
    );

    await expect(kakaoCallback('auth-code', AGE_CONFIRMATION)).resolves.toBe(mswAccessToken);
    expect(sent).toEqual({ code: 'auth-code', ageConfirmed: 'true', ageDocumentVersion: '1.0' });
    expect(tokenStorage.get()).toBeNull();
  });

  it('kakaoCallback: 응답에 토큰이 없으면 서버 오류', async () => {
    server.use(http.get('*/api/auth/kakao/callback', () => ok(null)));

    await expect(kakaoCallback('auth-code', AGE_CONFIRMATION)).rejects.toMatchObject({ kind: 'server' } satisfies Partial<AppError>);
  });

  it('appleNonce: 서버가 준 nonce를 돌려준다', async () => {
    server.use(http.get('*/api/auth/apple/nonce', () => ok('server-nonce')));

    await expect(appleNonce()).resolves.toBe('server-nonce');
  });

  it('appleNonce: 응답이 비어 있으면 서버 오류', async () => {
    server.use(http.get('*/api/auth/apple/nonce', () => ok(null)));

    await expect(appleNonce()).rejects.toMatchObject({ kind: 'server' } satisfies Partial<AppError>);
  });

  it('appleLogin: 토큰·코드·nonce와 만 14세 확인만 보내고 접근 토큰을 돌려준다(저장은 하지 않음)', async () => {
    let sentBody: unknown = null;
    server.use(
      http.post('*/api/auth/apple/login', async ({ request }) => {
        sentBody = await request.json();
        return ok({ accessToken: mswAccessToken });
      }),
    );

    const request = { identityToken: 'id-token', authorizationCode: 'auth-code', nonce: 'server-nonce', ...AGE_CONFIRMATION };
    await expect(appleLogin(request)).resolves.toBe(mswAccessToken);
    expect(sentBody).toEqual(request);
    expect(tokenStorage.get()).toBeNull();
  });

  // 공개 클라이언트는 401이어도 재발급·로그아웃을 하지 않고 오류를 그대로 던진다(화면이 앱 오류로 바꿔 안내함).
  it('appleLogin: 서버가 거절하면(nonce·토큰 불일치 401) 오류를 던진다', async () => {
    server.use(http.post('*/api/auth/apple/login', () => fail(401, 'UNAUTHORIZED', 'Apple nonce가 일치하지 않습니다.')));

    await expect(
      appleLogin({ identityToken: 'id-token', authorizationCode: 'auth-code', nonce: 'server-nonce', ...AGE_CONFIRMATION }),
    ).rejects.toMatchObject({ response: { status: 401 } });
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
