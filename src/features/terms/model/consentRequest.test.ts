import { describe, expect, it } from 'vitest';

import { CONSENT_ITEMS, REQUIRED_CONSENT_DOCUMENT_VERSION, type ConsentItem } from '../config/terms';
import { EMPTY_AGREEMENT, type AgreementState } from './agreement';
import {
  toOnboardingConsentRequest,
  toRequiredReagreements,
  type OnboardingConsentRequest,
} from './consentRequest';

const v = REQUIRED_CONSENT_DOCUMENT_VERSION;

// 이용약관만 2.1로 개정한 경우
const termsRevised: ConsentItem[] = CONSENT_ITEMS.map((item) =>
  item.key === 'termsOfService' ? { ...item, documentVersion: '2.1' } : item,
);

describe('toOnboardingConsentRequest', () => {
  it.each<[string, AgreementState, OnboardingConsentRequest]>([
    [
      '필수만 동의 → 필수 두 항목만 보냄',
      { termsOfService: true, profileCollection: true, aiCertTraining: false, usageAnalytics: false, ageConfirmation: false },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: true, documentVersion: v },
      },
    ],
    [
      '비활성 선택 동의(AI 학습·이용 기록 분석)는 켜져 있어도 보내지 않음',
      { termsOfService: true, profileCollection: true, aiCertTraining: true, usageAnalytics: true, ageConfirmation: false },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: true, documentVersion: v },
      },
    ],
    [
      '이용약관도 서버에 보냄',
      { ...EMPTY_AGREEMENT, termsOfService: true },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: false, documentVersion: v },
      },
    ],
  ])('%s', (_name, state, expected) => {
    expect(toOnboardingConsentRequest(state)).toEqual(expected);
  });

  it('항목마다 자기 문서 버전을 넣는다', () => {
    const request = toOnboardingConsentRequest(EMPTY_AGREEMENT, termsRevised);
    expect(request.termsOfService.documentVersion).toBe('2.1');
    expect(request.profileCollection.documentVersion).toBe(v);
  });
});

describe('toRequiredReagreements', () => {
  it('필수 항목(이용약관·개인정보 수집)만 서버 종류 이름으로 보낸다', () => {
    expect(toRequiredReagreements()).toEqual([
      { type: 'TERMS_OF_SERVICE', documentVersion: v },
      { type: 'PROFILE_COLLECTION', documentVersion: v },
    ]);
  });

  it('항목마다 자기 문서 버전을 쓴다', () => {
    expect(toRequiredReagreements(termsRevised)).toEqual([
      { type: 'TERMS_OF_SERVICE', documentVersion: '2.1' },
      { type: 'PROFILE_COLLECTION', documentVersion: v },
    ]);
  });
});
