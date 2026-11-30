import type { components } from '@shared/api/generated/schema';

import { TERMS_DOCUMENT_VERSION } from '../config/terms';
import type { AgreementState } from './agreement';

// 화면의 동의 상태 → 서버 가입 동의 요청(POST /api/privacy/consents/onboarding).
// 이용약관(termsOfService)은 서버에 아직 기록 칸이 없어 보내지 않는다. 화면에서 필수로만 확인한다.
export type OnboardingConsentRequest = components['schemas']['OnboardingRequest'];

export function toOnboardingConsentRequest(
  state: AgreementState,
  documentVersion: string = TERMS_DOCUMENT_VERSION,
): OnboardingConsentRequest {
  return {
    profileCollection: { agreed: state.profileCollection, documentVersion },
    aiCertTraining: { agreed: state.aiCertTraining, documentVersion },
  };
}
