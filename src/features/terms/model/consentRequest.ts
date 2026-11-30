import type { components } from '@shared/api/generated/schema';

import { TERMS_DOCUMENT_VERSION } from '../config/terms';
import type { AgreementState } from './agreement';

// 화면의 동의 상태 → 서버 가입 동의 요청(POST /api/privacy/consents/onboarding).
// 서버는 이용약관(termsOfService)·개인정보 수집(profileCollection)·AI 학습(aiCertTraining) 세 항목을 모두 필수 필드로 받는다
// (ConsentRequests.OnboardingRequest). 이용약관·개인정보 수집에 동의하지 않으면 서버가 403으로 거절한다.
// 생성 타입(schema.d.ts)이 이용약관 필드를 반영하기 전이라 여기서 더한다. gen:api로 갱신하면 이 확장은 지운다.
type Agreement = components['schemas']['Agreement'];

export type OnboardingConsentRequest = components['schemas']['OnboardingRequest'] & {
  termsOfService: Agreement;
};

export function toOnboardingConsentRequest(
  state: AgreementState,
  documentVersion: string = TERMS_DOCUMENT_VERSION,
): OnboardingConsentRequest {
  return {
    termsOfService: { agreed: state.termsOfService, documentVersion },
    profileCollection: { agreed: state.profileCollection, documentVersion },
    aiCertTraining: { agreed: state.aiCertTraining, documentVersion },
  };
}
