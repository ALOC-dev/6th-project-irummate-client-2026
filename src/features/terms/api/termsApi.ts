// 동의 API. 경로와 이름은 서버 PrivacyConsentController에 맞춘다.
// 동의 기록 조회(GET /api/privacy/consents/me)는 가입 단계 판정에 쓰여 auth feature에 있다.
import { apiClient } from '@shared/api';

import type { OnboardingConsentRequest, RequiredReagreement } from '../model/consentRequest';

// POST /api/privacy/consents/onboarding (operationId: submit). 성공은 204(본문 없음).
// 같은 내용을 다시 보내도 204다. 이미 낸 사용자가 다른 내용을 보내면 409 ONBOARDING_CONSENT_ALREADY_SUBMITTED.
export async function submitOnboardingConsents(request: OnboardingConsentRequest): Promise<void> {
  await apiClient.post('/api/privacy/consents/onboarding', request);
}

// PUT /api/privacy/consents/{type} (operationId: change). 필수 동의(이용약관·개인정보 수집)는 AGREE만 받는다. 성공은 204.
// 같은 버전에 이미 동의했으면 서버가 기록하지 않는다. 가입 동의 기록이 없으면 403 PROFILE_CONSENT_REQUIRED,
// 철회 처리된 필수 동의는 403 CONSENT_REQUIRES_SUPPORT(운영팀 문의), 버전 불일치 409 CONSENT_VERSION_CONFLICT.
export async function agreeRequiredConsent({ type, documentVersion }: RequiredReagreement): Promise<void> {
  await apiClient.put(`/api/privacy/consents/${type}`, { action: 'AGREE', documentVersion });
}

export const CONSENT_ERROR_CODES = {
  alreadySubmitted: 'ONBOARDING_CONSENT_ALREADY_SUBMITTED',
  versionConflict: 'CONSENT_VERSION_CONFLICT',
  profileRequired: 'PROFILE_CONSENT_REQUIRED',
  termsRequired: 'TERMS_CONSENT_REQUIRED',
  requiresSupport: 'CONSENT_REQUIRES_SUPPORT',
} as const;
