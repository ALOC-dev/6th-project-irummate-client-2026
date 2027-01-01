import { describe, expect, it } from 'vitest';

import {
  agreeOne,
  EMPTY_AGREEMENT,
  isAllAgreed,
  isRequiredSatisfied,
  toggleAll,
  toggleOne,
  type AgreementState,
} from './agreement';

const all: AgreementState = { termsOfService: true, profileCollection: true, aiCertTraining: true, usageAnalytics: true, ageConfirmation: false };
const requiredOnly: AgreementState = { termsOfService: true, profileCollection: true, aiCertTraining: false, usageAnalytics: false, ageConfirmation: false };
const oneRequired: AgreementState = { termsOfService: true, profileCollection: false, aiCertTraining: true, usageAnalytics: true, ageConfirmation: false };

describe('agreement', () => {
  it.each<[string, AgreementState, boolean, boolean]>([
    ['아무것도 동의 안 함', EMPTY_AGREEMENT, false, false],
    ['필수만 동의 → 충족, 전체 동의는 아님', requiredOnly, false, true],
    ['필수 하나가 빠짐 → 미충족', oneRequired, false, false],
    ['모두 동의', all, true, true],
  ])('%s', (_name, state, allAgreed, requiredSatisfied) => {
    expect(isAllAgreed(state)).toBe(allAgreed);
    expect(isRequiredSatisfied(state)).toBe(requiredSatisfied);
  });

  it.each<[string, AgreementState, AgreementState]>([
    ['아무것도 없음 → 모두 켬', EMPTY_AGREEMENT, all],
    ['일부만 켜짐 → 모두 켬', requiredOnly, all],
    ['모두 켜짐 → 모두 끔', all, EMPTY_AGREEMENT],
  ])('전체 동의 토글: %s', (_name, state, expected) => {
    expect(toggleAll(state)).toEqual(expected);
  });

  it('선택 하나를 끄면 전체 동의가 풀린다', () => {
    const next = toggleOne(all, 'aiCertTraining');
    expect(next).toEqual({ ...all, aiCertTraining: false });
    expect(isAllAgreed(next)).toBe(false);
    expect(isRequiredSatisfied(next)).toBe(true);
  });

  it.each<[string, AgreementState, AgreementState]>([
    ['꺼져 있으면 켠다', EMPTY_AGREEMENT, { ...EMPTY_AGREEMENT, termsOfService: true }],
    ['이미 켜져 있으면 그대로(끄지 않음)', all, all],
  ])('시트에서 동의: %s', (_name, state, expected) => {
    expect(agreeOne(state, 'termsOfService')).toEqual(expected);
  });

  it('이전 상태를 바꾸지 않는다', () => {
    const before = { ...EMPTY_AGREEMENT };
    toggleAll(before);
    toggleOne(before, 'profileCollection');
    agreeOne(before, 'aiCertTraining');
    expect(before).toEqual(EMPTY_AGREEMENT);
  });
});
