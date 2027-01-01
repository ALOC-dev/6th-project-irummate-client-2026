// 동의 API. 경로와 이름은 서버 PrivacyConsentController에 맞춘다.
// 동의 기록 조회(GET /api/privacy/consents/me)는 가입 단계 판정용으로 auth feature에도 있다.
// 여기서는 MY 개인정보 동의 관리의 선택 동의 상태를 읽는 데 쓴다(feature끼리 import하지 않음).
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { FAQ_TRANSFER_CONSENT, findConsentItem, TERMS_DOCUMENT_VERSION } from '../config/terms';
import { AI_CONSENT_TYPE, readAiConsentAgreed, type AiConsentAction, type OptionalConsentAction } from '../model/aiConsent';
import type { OnboardingConsentRequest, RequiredReagreement } from '../model/consentRequest';
import { findConsentView } from '../model/consentView';
import { readUsageAnalyticsAgreed, USAGE_ANALYTICS_CONSENT_TYPE } from '../model/usageAnalyticsConsent';

const FAQ_TRANSFER_CONSENT_TYPE = 'FAQ_OPENAI_TRANSFER';

async function findMyConsents(): Promise<unknown> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/privacy/consents/me');
  return unwrap(response.data);
}

// GET /api/privacy/consents/me (operationId: findMine) → AI 학습 활용 동의가 켜져 있는지
export async function findMyAiConsent(): Promise<boolean> {
  return readAiConsentAgreed(await findMyConsents());
}

// GET /api/privacy/consents/me → 이용 기록 분석 동의가 현재 버전으로 켜져 있는지
export async function findMyUsageAnalyticsConsent(): Promise<boolean> {
  return readUsageAnalyticsAgreed(await findMyConsents());
}

// PUT /api/privacy/consents/{type} (operationId: change). 성공은 204.
// 철회(WITHDRAW)는 언제든 되고, 동의(AGREE)는 현재 동의서 버전이어야 한다(다르면 409 CONSENT_VERSION_CONFLICT).
async function changeOptionalConsent(type: string, action: OptionalConsentAction, documentVersion: string): Promise<void> {
  await apiClient.put(`/api/privacy/consents/${type}`, { action, documentVersion });
}

// AI FAQ 국외이전(FAQ_OPENAI_TRANSFER). 동의한 버전과 관계없이 AGREED면 켜짐이다(예전 버전에 동의했어도 철회할 수 있어야 함).
export async function findMyFaqTransferConsent(): Promise<boolean> {
  return findConsentView(await findMyConsents(), FAQ_TRANSFER_CONSENT_TYPE)?.status === 'AGREED';
}

// 서버는 FAQ 동의의 철회(WITHDRAW)를 언제든 받는다. 새 동의는 이룸봇 첫 질문 안내에서만 받는다.
export async function changeFaqTransferConsent(action: OptionalConsentAction): Promise<void> {
  await changeOptionalConsent(FAQ_TRANSFER_CONSENT_TYPE, action, FAQ_TRANSFER_CONSENT.documentVersion);
}

export async function changeAiConsent(action: AiConsentAction): Promise<void> {
  await changeOptionalConsent(AI_CONSENT_TYPE, action, TERMS_DOCUMENT_VERSION);
}

export async function changeUsageAnalyticsConsent(
  action: OptionalConsentAction,
  documentVersion: string = findConsentItem('usageAnalytics')?.documentVersion ?? TERMS_DOCUMENT_VERSION,
): Promise<void> {
  await changeOptionalConsent(USAGE_ANALYTICS_CONSENT_TYPE, action, documentVersion);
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
