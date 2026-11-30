// 동의 API. 경로와 이름은 서버 PrivacyConsentController에 맞춘다.
// 동의 기록 조회(GET /api/privacy/consents/me)는 가입 단계 판정용으로 auth feature에도 있다.
// 여기서는 MY 개인정보 설정의 AI 학습 활용 동의 상태를 읽는 데 쓴다(feature끼리 import하지 않음).
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { TERMS_DOCUMENT_VERSION } from '../config/terms';
import { AI_CONSENT_TYPE, readAiConsentAgreed, type AiConsentAction } from '../model/aiConsent';
import type { OnboardingConsentRequest, RequiredReagreement } from '../model/consentRequest';

// GET /api/privacy/consents/me (operationId: findMine) → AI 학습 활용 동의가 켜져 있는지
export async function findMyAiConsent(): Promise<boolean> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/privacy/consents/me');
  return readAiConsentAgreed(unwrap(response.data));
}

// PUT /api/privacy/consents/AI_CERT_TRAINING (operationId: change). 성공은 204.
// 철회(WITHDRAW)는 언제든 되고, 동의(AGREE)는 현재 동의서 버전이어야 한다(다르면 409 CONSENT_VERSION_CONFLICT).
export async function changeAiConsent(action: AiConsentAction): Promise<void> {
  await apiClient.put(`/api/privacy/consents/${AI_CONSENT_TYPE}`, {
    action,
    documentVersion: TERMS_DOCUMENT_VERSION,
  });
}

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
