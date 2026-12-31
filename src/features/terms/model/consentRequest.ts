import type { components } from '@shared/api/generated/schema';

import { CONSENT_ITEMS, type ConsentItem, type ConsentKey } from '../config/terms';
import type { AgreementState } from './agreement';

// 화면의 동의 상태 → 서버 가입 동의 요청(POST /api/privacy/consents/onboarding).
// 서버는 이용약관(termsOfService)·개인정보 수집(profileCollection)·AI 학습(aiCertTraining) 세 항목을 모두 필수 필드로 받는다
// (ConsentRequests.OnboardingRequest). 이용약관·개인정보 수집에 동의하지 않으면 서버가 403으로 거절한다.
// 생성 타입(schema.d.ts)이 이용약관 필드를 반영하기 전이라 여기서 더한다. gen:api로 갱신하면 이 확장은 지운다.
type Agreement = components['schemas']['Agreement'];

export type OnboardingConsentRequest = components['schemas']['OnboardingRequest'] & {
  termsOfService: Agreement;
};

// 화면 키 → 서버 동의 종류(ConsentType)
export const SERVER_CONSENT_TYPE = {
  termsOfService: 'TERMS_OF_SERVICE',
  profileCollection: 'PROFILE_COLLECTION',
  aiCertTraining: 'AI_CERT_TRAINING',
  usageAnalytics: 'USAGE_ANALYTICS',
} as const satisfies Record<ConsentKey, string>;

export type RequiredConsentType = 'TERMS_OF_SERVICE' | 'PROFILE_COLLECTION';

// 필수 동의 재동의 1건(PUT /api/privacy/consents/{type}, action AGREE)
export interface RequiredReagreement {
  type: RequiredConsentType;
  documentVersion: string;
}

function versionOf(items: readonly ConsentItem[], key: ConsentKey): string {
  const item = items.find((candidate) => candidate.key === key);
  if (!item) throw new Error(`동의 항목이 없습니다: ${key}`);
  return item.documentVersion;
}

export function toOnboardingConsentRequest(
  state: AgreementState,
  items: readonly ConsentItem[] = CONSENT_ITEMS,
): OnboardingConsentRequest {
  return {
    termsOfService: { agreed: state.termsOfService, documentVersion: versionOf(items, 'termsOfService') },
    profileCollection: { agreed: state.profileCollection, documentVersion: versionOf(items, 'profileCollection') },
    aiCertTraining: { agreed: state.aiCertTraining, documentVersion: versionOf(items, 'aiCertTraining') },
  };
}

// 이용 기록 분석 동의는 가입 동의 제출에 넣지 않고, 제출이 성공한 뒤 켜져 있을 때만 따로 보낸다.
// 꺼져 있으면 보내지 않는다(서버가 DECLINE을 받지 않는다).
export function toUsageAnalyticsAgreement(
  state: AgreementState,
  items: readonly ConsentItem[] = CONSENT_ITEMS,
): { documentVersion: string } | null {
  return state.usageAnalytics ? { documentVersion: versionOf(items, 'usageAnalytics') } : null;
}

// 이미 가입 동의를 낸 사용자가 약관 화면에 다시 온 경우(필수 동의가 빠졌거나 예전 버전) 다시 받을 항목.
// 필수 항목을 모두 보낸다. 서버는 같은 버전에 이미 동의한 항목은 기록하지 않는다(ADR 0009 결정 7).
export function toRequiredReagreements(items: readonly ConsentItem[] = CONSENT_ITEMS): RequiredReagreement[] {
  return items
    .filter((item) => item.required)
    .map((item) => ({
      type: SERVER_CONSENT_TYPE[item.key] as RequiredConsentType,
      documentVersion: item.documentVersion,
    }));
}
