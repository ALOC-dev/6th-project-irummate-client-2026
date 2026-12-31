import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { AppError, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { setMswTermsRecordMissing } from '@test/msw/handlers/terms';

import { CONSENT_ITEMS } from '../config/terms';
import { toOnboardingConsentRequest } from '../model/consentRequest';
import { agreeRequiredConsent, submitOnboardingConsents } from './termsApi';

const requiredOnly = { termsOfService: true, profileCollection: true, aiCertTraining: false, usageAnalytics: false };

// 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
const outdatedItems = CONSENT_ITEMS.map((item) => ({ ...item, documentVersion: '0.9' }));

function loggedIn() {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'onboarding', stage: 'terms' });
}

describe('submitOnboardingConsents', () => {
  it('서버 모양 그대로 보내고, 204면 끝난다', async () => {
    loggedIn();
    let sent: unknown = null;
    server.use(
      http.post('*/api/privacy/consents/onboarding', async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(submitOnboardingConsents(toOnboardingConsentRequest(requiredOnly))).resolves.toBeUndefined();
    expect(sent).toEqual({
      termsOfService: { agreed: true, documentVersion: '1.0' },
      profileCollection: { agreed: true, documentVersion: '1.0' },
      aiCertTraining: { agreed: false, documentVersion: '1.0' },
    });
  });

  it('필수 동의가 없으면 403 PROFILE_CONSENT_REQUIRED', async () => {
    loggedIn();

    await expect(
      submitOnboardingConsents(toOnboardingConsentRequest({ ...requiredOnly, profileCollection: false })),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'PROFILE_CONSENT_REQUIRED' } satisfies Partial<AppError>);
  });

  it('이용약관에 동의하지 않으면 403 TERMS_CONSENT_REQUIRED', async () => {
    loggedIn();

    await expect(
      submitOnboardingConsents(toOnboardingConsentRequest({ ...requiredOnly, termsOfService: false })),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'TERMS_CONSENT_REQUIRED' } satisfies Partial<AppError>);
  });

  it('문서 버전이 서버와 다르면 409 CONSENT_VERSION_CONFLICT', async () => {
    loggedIn();

    await expect(submitOnboardingConsents(toOnboardingConsentRequest(requiredOnly, outdatedItems))).rejects.toMatchObject({
      kind: 'conflict',
      code: 'CONSENT_VERSION_CONFLICT',
    } satisfies Partial<AppError>);
  });
});

describe('agreeRequiredConsent', () => {
  it('AGREE와 문서 버전을 보내고, 204면 끝난다', async () => {
    loggedIn();
    setSessionScenario({ session: 'onboarding', stage: 'intro' });
    let sent: unknown = null;
    server.use(
      http.put('*/api/privacy/consents/TERMS_OF_SERVICE', async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(agreeRequiredConsent({ type: 'TERMS_OF_SERVICE', documentVersion: '1.0' })).resolves.toBeUndefined();
    expect(sent).toEqual({ action: 'AGREE', documentVersion: '1.0' });
  });

  it('이용약관 기록이 없는 계정: 가입 동의는 409, 이용약관 재동의는 204', async () => {
    loggedIn();
    setSessionScenario({ session: 'onboarding', stage: 'intro' });
    setMswTermsRecordMissing(true);

    await expect(submitOnboardingConsents(toOnboardingConsentRequest(requiredOnly))).rejects.toMatchObject({
      kind: 'conflict',
      code: 'ONBOARDING_CONSENT_ALREADY_SUBMITTED',
    } satisfies Partial<AppError>);
    await expect(agreeRequiredConsent({ type: 'TERMS_OF_SERVICE', documentVersion: '1.0' })).resolves.toBeUndefined();
  });

  it('가입 동의 기록이 없으면 403 PROFILE_CONSENT_REQUIRED', async () => {
    loggedIn();

    await expect(agreeRequiredConsent({ type: 'PROFILE_COLLECTION', documentVersion: '1.0' })).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'PROFILE_CONSENT_REQUIRED',
    } satisfies Partial<AppError>);
  });
});
