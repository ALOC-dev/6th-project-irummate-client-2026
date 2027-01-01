import { beforeEach, describe, expect, it } from 'vitest';

import {
  basicInfoDraftStorage,
  PHONE_VERIFICATION_SAVE_WINDOW_MS,
  toBasicInfoDraft,
  toRestoredPhoneVerification,
  toStoredPhoneVerification,
  type StoredPhoneVerification,
} from './basicInfoDraft';
import { INITIAL_PHONE_VERIFICATION, PHONE_VERIFICATION_MESSAGES, type PhoneVerificationState } from './phoneVerification';

const NOW = 1_000_000;
const FORM = {
  realName: '김이룸',
  age: '21',
  gender: 'FEMALE',
  phoneNumber: '010-1234-5678',
  studentId: '2026920000',
  department: '컴퓨터과학부',
};
const CHALLENGE = { verificationId: 'v-1', recipient: '1666-3538', messageBody: '이룸매이트 abc', expiresAt: NOW + 60_000 };
const AWAITING: StoredPhoneVerification = {
  step: 'awaiting',
  target: FORM.phoneNumber,
  challenge: CHALLENGE,
  lastCheckedAt: null,
  checkCount: 1,
};
const VERIFIED: StoredPhoneVerification = { ...AWAITING, step: 'verified', lastCheckedAt: NOW - 1000 };

function raw(overrides: Record<string, unknown> = {}) {
  return { version: 1, userId: 'u-1', form: FORM, verification: AWAITING, ...overrides };
}

describe('toStoredPhoneVerification', () => {
  const base: PhoneVerificationState = {
    ...INITIAL_PHONE_VERIFICATION,
    target: FORM.phoneNumber,
    challenge: CHALLENGE,
    checkCount: 1,
  };

  it.each([
    ['인증 전', { ...INITIAL_PHONE_VERIFICATION }, null],
    ['시작하는 중(받은 본문 없음)', { ...base, step: 'starting', challenge: null }, null],
    ['번호를 바꿔 처음 상태', { ...base, step: 'idle' }, null],
    ['대기', { ...base, step: 'awaiting' }, 'awaiting'],
    ['확인 요청 중 → 대기로 남김', { ...base, step: 'confirming' }, 'awaiting'],
    ['완료', { ...base, step: 'verified' }, 'verified'],
  ] as const)('%s', (_, state, expected) => {
    expect(toStoredPhoneVerification(state as PhoneVerificationState)?.step ?? null).toBe(expected);
  });
});

describe('toRestoredPhoneVerification', () => {
  it('완료였으면 완료 문구를 다시 붙이고, 대기였으면 문구 없이 되살린다', () => {
    expect(toRestoredPhoneVerification(VERIFIED).phoneMessage?.text).toBe(PHONE_VERIFICATION_MESSAGES.verified);
    expect(toRestoredPhoneVerification(AWAITING)).toMatchObject({ step: 'awaiting', checkCount: 1, phoneMessage: null });
  });
});

describe('toBasicInfoDraft', () => {
  it.each([
    ['대기 중, 인증 요청 기한 전', raw(), NOW, true],
    ['대기 중, 인증 요청 기한이 지남', raw(), CHALLENGE.expiresAt, false],
    ['완료, 저장 기한(10분) 전', raw({ verification: VERIFIED }), NOW, true],
    ['완료, 저장 기한이 지남', raw({ verification: VERIFIED }), VERIFIED.lastCheckedAt! + PHONE_VERIFICATION_SAVE_WINDOW_MS, false],
    ['완료인데 인증 시각 없음', raw({ verification: { ...VERIFIED, lastCheckedAt: null } }), NOW, false],
    ['다른 사용자', raw({ userId: 'u-2' }), NOW, false],
    ['다른 저장 형식', raw({ version: 2 }), NOW, false],
    ['성별 값이 다름', raw({ form: { ...FORM, gender: 'X' } }), NOW, false],
    ['확인 횟수를 모두 씀', raw({ verification: { ...AWAITING, checkCount: 5 } }), NOW, false],
    ['인증 ID 없음', raw({ verification: { ...AWAITING, challenge: { ...CHALLENGE, verificationId: '' } } }), NOW, false],
    ['값이 아님', 'text', NOW, false],
  ])('%s', (_, value, now, valid) => {
    expect(toBasicInfoDraft(value, 'u-1', now) !== null).toBe(valid);
  });

  it('목록에 없는 학과는 그 칸만 비운다', () => {
    expect(toBasicInfoDraft(raw({ form: { ...FORM, department: '없는학과' } }), 'u-1', NOW)?.form.department).toBe('');
  });
});

describe('basicInfoDraftStorage', () => {
  const KEY = 'irummate.basicInfoDraft';

  beforeEach(() => window.localStorage.clear());

  it('남긴 값을 같은 사용자가 읽는다', () => {
    const draft = toBasicInfoDraft(raw(), 'u-1', NOW)!;
    basicInfoDraftStorage.write(draft);
    expect(basicInfoDraftStorage.read('u-1', NOW)).toEqual(draft);
  });

  it.each([
    ['다른 사용자가 읽음', JSON.stringify(raw()), 'u-2'],
    ['기한이 지남', JSON.stringify(raw({ verification: { ...AWAITING, challenge: { ...CHALLENGE, expiresAt: NOW } } })), 'u-1'],
    ['JSON이 깨짐', '{', 'u-1'],
  ])('쓸 수 없는 값은 읽으면서 지운다: %s', (_, text, userId) => {
    window.localStorage.setItem(KEY, text);
    expect(basicInfoDraftStorage.read(userId, NOW)).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});
