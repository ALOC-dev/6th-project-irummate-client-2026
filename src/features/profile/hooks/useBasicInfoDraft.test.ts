import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { USER_INPUT_STORAGE_PREFIXES } from '@shared/config/deviceStorage';

import type { BasicInfoForm } from '../model/basicInfoSchema';
import { PHONE_VERIFICATION_SAVE_WINDOW_MS } from '../model/basicInfoDraft';
import { INITIAL_PHONE_VERIFICATION, type PhoneVerificationState } from '../model/phoneVerification';
import { useKeepBasicInfoDraft, type UseKeepBasicInfoDraftOptions } from './useBasicInfoDraft';

// 화면이 열려 있는 동안 기한이 되면 지운다(ADR 0029 결정 11).
const NOW = 1_000_000;
const KEY = `${USER_INPUT_STORAGE_PREFIXES.basicInfoDraft}u-1`;
const FORM: BasicInfoForm = {
  realName: '김이룸',
  age: '21',
  gender: 'FEMALE',
  phoneNumber: '010-1234-5678',
  studentId: '2026920000',
  department: '컴퓨터과학부',
};
const AWAITING: PhoneVerificationState = {
  ...INITIAL_PHONE_VERIFICATION,
  target: FORM.phoneNumber,
  step: 'awaiting',
  challenge: { verificationId: 'v-1', recipient: '1666-3538', messageBody: '이룸매이트 abc', expiresAt: NOW + 60_000 },
};
const VERIFIED: PhoneVerificationState = { ...AWAITING, step: 'verified', lastCheckedAt: NOW - 1000 };

function renderKeep(verification: PhoneVerificationState) {
  return renderHook((props: UseKeepBasicInfoDraftOptions) => useKeepBasicInfoDraft(props), {
    initialProps: { userId: 'u-1', form: FORM, verification },
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useKeepBasicInfoDraft', () => {
  it.each([
    ['대기 중: 인증 요청이 끝나는 시각', AWAITING, 60_000],
    ['완료: 인증하고 10분 뒤', VERIFIED, PHONE_VERIFICATION_SAVE_WINDOW_MS - 1000],
  ])('화면이 열려 있으면 기한에 지운다: %s', (_, verification, remaining) => {
    renderKeep(verification);
    expect(window.localStorage.getItem(KEY)).not.toBeNull();
    vi.advanceTimersByTime(remaining - 1);
    expect(window.localStorage.getItem(KEY)).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('기한이 지난 뒤 입력해도 다시 남기지 않는다', () => {
    const { rerender } = renderKeep(AWAITING);
    vi.advanceTimersByTime(60_000);
    rerender({ userId: 'u-1', form: { ...FORM, realName: '김이룸매' }, verification: AWAITING });
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('남긴 값에 지울 시각을 함께 적는다', () => {
    renderKeep(AWAITING);
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toMatchObject({ expiresAt: NOW + 60_000 });
  });

  it('돌려준 함수는 이 사용자의 값을 지운다', () => {
    const { result } = renderKeep(AWAITING);
    result.current();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});
