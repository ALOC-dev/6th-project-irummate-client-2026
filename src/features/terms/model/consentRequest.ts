import type { components } from '@shared/api/generated/schema';

import { CONSENT_ITEMS, NEW_MEMBER_SIGNUP_ITEMS, type ConsentItem, type ConsentKey, type ServerConsentKey } from '../config/terms';
import type { AgreementState } from './agreement';

// 화면의 동의 상태 → 서버 가입 동의 요청(POST /api/privacy/consents/onboarding).
// 서버는 이용약관(termsOfService)·개인정보 수집(profileCollection)을 필수 필드로 받는다(ConsentRequests.OnboardingRequest).
// 동의하지 않으면 서버가 403으로 거절한다. AI 학습(aiCertTraining)은 동의안 v2.0에서 비활성이라 보내지 않는다.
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
} as const satisfies Record<ServerConsentKey, string>;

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
  };
}

// 신규 회원 가입 화면의 동의 → 가입 요청(POST /api/auth/signup)의 동의 부분(이슈 #160). 임시 가입 토큰은 auth가 붙인다.
// auth의 SignupConsents와 모양이 같다(feature끼리 import하지 않아 페이지가 잇는다).
export interface SignupConsents {
  ageConfirmed: true;
  ageDocumentVersion: string;
  termsOfService: { agreed: boolean; documentVersion: string };
  profileCollection: { agreed: boolean; documentVersion: string };
}

export function toSignupConsents(
  state: AgreementState,
  items: readonly ConsentItem[] = NEW_MEMBER_SIGNUP_ITEMS,
): SignupConsents | null {
  // 필수를 모두 동의해야 가입 요청을 만든다. 만 14세 확인은 true만 보낼 수 있다.
  if (!items.filter((item) => item.required).every((item) => state[item.key])) return null;
  return {
    ageConfirmed: true,
    ageDocumentVersion: versionOf(items, 'ageConfirmation'),
    termsOfService: { agreed: true, documentVersion: versionOf(items, 'termsOfService') },
    profileCollection: { agreed: true, documentVersion: versionOf(items, 'profileCollection') },
  };
}

// 이미 가입 동의를 낸 사용자가 약관 화면에 다시 온 경우(필수 동의가 빠졌거나 예전 버전) 다시 받을 항목.
// 필수 항목을 모두 보낸다. 서버는 같은 버전에 이미 동의한 항목은 기록하지 않는다(ADR 0009 결정 7).
export function toRequiredReagreements(items: readonly ConsentItem[] = CONSENT_ITEMS): RequiredReagreement[] {
  return items
    .filter((item) => item.required)
    .map((item) => ({
      type: SERVER_CONSENT_TYPE[item.key as ServerConsentKey] as RequiredConsentType,
      documentVersion: item.documentVersion,
    }));
}
