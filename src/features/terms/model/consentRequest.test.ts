import { describe, expect, it } from 'vitest';

import { CONSENT_ITEMS, TERMS_DOCUMENT_VERSION, type ConsentItem } from '../config/terms';
import { EMPTY_AGREEMENT, type AgreementState } from './agreement';
import {
  toOnboardingConsentRequest,
  toRequiredReagreements,
  toUsageAnalyticsAgreement,
  type OnboardingConsentRequest,
} from './consentRequest';

const v = TERMS_DOCUMENT_VERSION;

// 이용약관만 1.1로 개정한 경우
const termsRevised: ConsentItem[] = CONSENT_ITEMS.map((item) =>
  item.key === 'termsOfService' ? { ...item, documentVersion: '1.1' } : item,
);

describe('toOnboardingConsentRequest', () => {
  it.each<[string, AgreementState, OnboardingConsentRequest]>([
    [
      '필수만 동의 → AI는 거부로 보냄',
      { termsOfService: true, profileCollection: true, aiCertTraining: false, usageAnalytics: false },
      {
        termsOfService: { agreed: true, documentVersion: v },
        profileCollection: { agreed: true, documentVersion: v },
        aiCertTraining: { agreed: false, documentVersion: v },
      },
    ],
    [
      '모두 동의',
      { termsOfService: true, profileCollection: true, aiCertTraining: true, usageAnalytics: true },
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

  it('항목마다 자기 문서 버전을 넣는다', () => {
    const request = toOnboardingConsentRequest(EMPTY_AGREEMENT, termsRevised);
    expect(request.termsOfService.documentVersion).toBe('1.1');
    expect(request.profileCollection.documentVersion).toBe(v);
    expect(request.aiCertTraining?.documentVersion).toBe(v);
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
      { type: 'TERMS_OF_SERVICE', documentVersion: '1.1' },
      { type: 'PROFILE_COLLECTION', documentVersion: v },
    ]);
  });
});

describe('toUsageAnalyticsAgreement', () => {
  it('켜져 있을 때만 그 항목의 문서 버전으로 보낸다', () => {
    expect(toUsageAnalyticsAgreement({ ...EMPTY_AGREEMENT, usageAnalytics: true })).toEqual({ documentVersion: v });
    expect(toUsageAnalyticsAgreement(EMPTY_AGREEMENT)).toBeNull();
  });

  it('항목의 문서 버전을 쓴다', () => {
    const revised = CONSENT_ITEMS.map((item) => (item.key === 'usageAnalytics' ? { ...item, documentVersion: '1.1' } : item));
    expect(toUsageAnalyticsAgreement({ ...EMPTY_AGREEMENT, usageAnalytics: true }, revised)).toEqual({ documentVersion: '1.1' });
  });
});
