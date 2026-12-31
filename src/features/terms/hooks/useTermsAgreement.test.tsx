import { act, renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { getMswUsageAnalyticsConsent, setMswTermsRecordMissing } from '@test/msw/handlers/terms';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { useTermsAgreement } from './useTermsAgreement';

// 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
// 제출 후 세션 재확인 → 다음 단계 이동은 페이지가 잇는 일이라 가입 흐름 테스트에서 본다.
function setup() {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'onboarding', stage: 'terms' });
  const onSubmitted = vi.fn(() => Promise.resolve(true));
  const view = renderHook(() => useTermsAgreement({ onSubmitted }));
  return { ...view, onSubmitted };
}

// 동의 요청 순서(메서드와 경로)를 모은다.
function recordConsentRequests() {
  const calls: string[] = [];
  server.events.on('request:start', ({ request }) => {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/privacy/consents/') && request.method !== 'GET') calls.push(`${request.method} ${path}`);
  });
  return calls;
}

function countSubmits() {
  const calls: string[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'POST' && request.url.includes('/api/privacy/consents/onboarding')) calls.push(request.url);
  });
  return calls;
}

describe('useTermsAgreement', () => {
  it('필수를 모두 동의해야 제출할 수 있다', () => {
    const { result } = setup();
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.toggle('termsOfService'));
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.agreeFromSheet('profileCollection'));
    expect(result.current.canSubmit).toBe(true);
    expect(result.current.allAgreed).toBe(false);
  });

  it('필수가 모자라면 submit은 요청을 보내지 않는다', async () => {
    const { result, onSubmitted } = setup();
    const calls = countSubmits();

    await act(() => result.current.submit());

    expect(calls).toHaveLength(0);
    expect(onSubmitted).not.toHaveBeenCalled();
    server.events.removeAllListeners('request:start');
  });

  it('제출이 성공하면 onSubmitted(세션 재확인)를 부른다', async () => {
    const { result, onSubmitted } = setup();
    act(() => result.current.toggleAll());

    await act(() => result.current.submit());

    expect(onSubmitted).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
    expect(result.current.isSubmitting).toBe(false);
  });

  it('이미 동의를 낸 사용자(409 이미 제출)는 필수 동의를 다시 받고 onSubmitted를 부른다', async () => {
    const { result, onSubmitted } = setup();
    // 서버가 이용약관을 기록하기 전에 가입 동의를 낸 계정: 개인정보 수집 동의는 있고 이용약관 기록은 없다.
    setSessionScenario({ session: 'onboarding', stage: 'intro' });
    setMswTermsRecordMissing(true);
    const puts: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'PUT') puts.push(new URL(request.url).pathname);
    });
    act(() => result.current.toggleAll());

    await act(() => result.current.submit());

    expect(result.current.error).toBeNull();
    expect(puts).toEqual(['/api/privacy/consents/TERMS_OF_SERVICE', '/api/privacy/consents/PROFILE_COLLECTION']);
    expect(onSubmitted).toHaveBeenCalledTimes(1);
    server.events.removeAllListeners('request:start');
  });

  it('철회 처리된 필수 동의는 재동의가 막혀 서버 안내(운영팀 문의)를 남긴다', async () => {
    const { result, onSubmitted } = setup();
    setSessionScenario({ session: 'onboarding', stage: 'intro' });
    server.use(
      http.post('*/api/privacy/consents/onboarding', () =>
        fail(409, 'ONBOARDING_CONSENT_ALREADY_SUBMITTED', '가입 동의 제출이 이미 완료됐습니다.'),
      ),
      http.put('*/api/privacy/consents/PROFILE_COLLECTION', () =>
        fail(403, 'CONSENT_REQUIRES_SUPPORT', '철회 처리된 필수 동의는 운영팀에 문의해 주세요.'),
      ),
    );
    act(() => result.current.toggleAll());

    await act(() => result.current.submit());

    expect(result.current.error).toMatchObject({
      code: 'CONSENT_REQUIRES_SUPPORT',
      message: '철회 처리된 필수 동의는 운영팀에 문의해 주세요.',
    });
    expect(result.current.isSubmitting).toBe(false);
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('그 밖의 실패는 오류를 남기고 onSubmitted를 부르지 않는다', async () => {
    const { result, onSubmitted } = setup();
    server.use(
      http.post('*/api/privacy/consents/onboarding', () =>
        fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.'),
      ),
    );
    act(() => result.current.toggleAll());

    await act(() => result.current.submit());

    expect(result.current.error).toMatchObject({ code: 'CONSENT_VERSION_CONFLICT' });
    expect(result.current.isSubmitting).toBe(false);
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('네트워크 끊김도 오류로 남긴다', async () => {
    const { result, onSubmitted } = setup();
    server.use(http.post('*/api/privacy/consents/onboarding', () => HttpResponse.error()));
    act(() => result.current.toggleAll());

    await act(() => result.current.submit());

    expect(result.current.error).toMatchObject({ kind: 'network' });
    expect(onSubmitted).not.toHaveBeenCalled();
  });

  it('다시 제출하면 이전 오류를 지운다', async () => {
    const { result } = setup();
    server.use(http.post('*/api/privacy/consents/onboarding', () => HttpResponse.error()));
    act(() => result.current.toggleAll());
    await act(() => result.current.submit());
    expect(result.current.error).not.toBeNull();

    server.resetHandlers();
    await act(() => result.current.submit());

    expect(result.current.error).toBeNull();
  });

  describe('서비스 이용 기록 분석 동의(선택)', () => {
    it('체크하지 않으면 가입 동의만 내고 따로 보내지 않는다', async () => {
      const { result, onSubmitted } = setup();
      const calls = recordConsentRequests();
      act(() => result.current.toggle('termsOfService'));
      act(() => result.current.toggle('profileCollection'));

      await act(() => result.current.submit());

      expect(calls).toEqual(['POST /api/privacy/consents/onboarding']);
      expect(onSubmitted).toHaveBeenCalledTimes(1);
      expect(getMswUsageAnalyticsConsent()).toBe('NOT_DECIDED');
      server.events.removeAllListeners('request:start');
    });

    it('체크하면 가입 동의가 접수된 뒤 동의를 보내고, 가입 요청 본문에는 넣지 않는다', async () => {
      const { result, onSubmitted } = setup();
      const calls = recordConsentRequests();
      let onboardingBody: Record<string, unknown> = {};
      server.events.on('request:start', async ({ request }) => {
        if (request.url.includes('/onboarding')) onboardingBody = (await request.clone().json()) as Record<string, unknown>;
      });
      act(() => result.current.toggleAll());
      expect(result.current.state.usageAnalytics).toBe(true);

      await act(() => result.current.submit());

      expect(calls).toEqual(['POST /api/privacy/consents/onboarding', 'PUT /api/privacy/consents/USAGE_ANALYTICS']);
      expect(onboardingBody).not.toHaveProperty('usageAnalytics');
      expect(getMswUsageAnalyticsConsent()).toBe('AGREED');
      expect(onSubmitted).toHaveBeenCalledTimes(1);
      server.events.removeAllListeners('request:start');
    });

    it('동의 전송이 실패해도 가입은 계속한다', async () => {
      const { result, onSubmitted } = setup();
      server.use(
        http.put('*/api/privacy/consents/USAGE_ANALYTICS', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')),
      );
      act(() => result.current.toggleAll());

      await act(() => result.current.submit());

      expect(result.current.error).toBeNull();
      expect(onSubmitted).toHaveBeenCalledTimes(1);
      expect(result.current.isSubmitting).toBe(false);
    });

    it('가입 동의가 실패하면 보내지 않는다', async () => {
      const { result } = setup();
      const calls = recordConsentRequests();
      server.use(
        http.post('*/api/privacy/consents/onboarding', () =>
          fail(409, 'CONSENT_VERSION_CONFLICT', '현재 동의서를 다시 확인해 주세요.'),
        ),
      );
      act(() => result.current.toggleAll());

      await act(() => result.current.submit());

      expect(calls).toEqual(['POST /api/privacy/consents/onboarding']);
      server.events.removeAllListeners('request:start');
    });
  });
});
