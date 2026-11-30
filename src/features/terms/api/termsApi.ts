// 동의 API. 경로와 이름은 서버 PrivacyConsentController에 맞춘다.
// 동의 기록 조회(GET /api/privacy/consents/me)는 가입 단계 판정에 쓰여 auth feature에 있다.
import { apiClient } from '@shared/api';

import type { OnboardingConsentRequest } from '../model/consentRequest';

// POST /api/privacy/consents/onboarding (operationId: submit). 성공은 204(본문 없음).
// 같은 내용을 다시 보내도 204다. 이미 낸 사용자가 다른 내용을 보내면 409 ONBOARDING_CONSENT_ALREADY_SUBMITTED.
export async function submitOnboardingConsents(request: OnboardingConsentRequest): Promise<void> {
  await apiClient.post('/api/privacy/consents/onboarding', request);
}

export const CONSENT_ERROR_CODES = {
  alreadySubmitted: 'ONBOARDING_CONSENT_ALREADY_SUBMITTED',
  versionConflict: 'CONSENT_VERSION_CONFLICT',
  profileRequired: 'PROFILE_CONSENT_REQUIRED',
  termsRequired: 'TERMS_CONSENT_REQUIRED',
} as const;
