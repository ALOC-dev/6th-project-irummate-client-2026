import { describe, expect, it } from 'vitest';

import { TERMS_DOCUMENT_VERSION } from '../config/terms';
import { EMPTY_AGREEMENT, type AgreementState } from './agreement';
import { toOnboardingConsentRequest, type OnboardingConsentRequest } from './consentRequest';

const v = TERMS_DOCUMENT_VERSION;

describe('toOnboardingConsentRequest', () => {
  it.each<[string, AgreementState, OnboardingConsentRequest]>([
    [
      '필수만 동의 → AI는 거부로 보냄',
      { termsOfService: true, profileCollection: true, aiCertTraining: false },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: true, documentVersion: v },
        aiCertTraining: { agreed: false, documentVersion: v },
      },
    ],
    [
      '모두 동의',
      { termsOfService: true, profileCollection: true, aiCertTraining: true },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: true, documentVersion: v },
        aiCertTraining: { agreed: true, documentVersion: v },
      },
    ],
    [
      '이용약관도 서버에 보냄',
      { ...EMPTY_AGREEMENT, termsOfService: true },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: false, documentVersion: v },
        aiCertTraining: { agreed: false, documentVersion: v },
      },
    ],
  ])('%s', (_name, state, expected) => {
    expect(toOnboardingConsentRequest(state)).toEqual(expected);
  });

  it('문서 버전을 받아 세 항목에 그대로 넣는다', () => {
    const request = toOnboardingConsentRequest(EMPTY_AGREEMENT, '2.0');
    expect(request.termsOfService.documentVersion).toBe('2.0');
    expect(request.profileCollection.documentVersion).toBe('2.0');
    expect(request.aiCertTraining.documentVersion).toBe('2.0');
  });
});
