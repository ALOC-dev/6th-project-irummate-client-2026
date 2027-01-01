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
  return { expiresAt: CHALLENGE.expiresAt, form: FORM, verification: AWAITING, ...overrides };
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
    expect(toStoredPhoneVerification(state as PhoneVerificationState, FORM.phoneNumber)?.step ?? null).toBe(expected);
  });

  it.each([
    ['대기', 'awaiting'],
    ['완료', 'verified'],
  ] as const)('%s 중 전화번호 칸을 인증한 번호와 다르게 고치면 남기지 않는다', (_, step) => {
    expect(toStoredPhoneVerification({ ...base, step }, '010-9999-9999')).toBeNull();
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
    ['성별 값이 다름', raw({ form: { ...FORM, gender: 'X' } }), NOW, false],
    ['확인 횟수를 모두 씀', raw({ verification: { ...AWAITING, checkCount: 5 } }), NOW, false],
    ['인증 ID 없음', raw({ verification: { ...AWAITING, challenge: { ...CHALLENGE, verificationId: '' } } }), NOW, false],
    ['값이 아님', 'text', NOW, false],
  ])('%s', (_, value, now, valid) => {
    expect(toBasicInfoDraft(value, now) !== null).toBe(valid);
  });

  it('목록에 없는 학과는 그 칸만 비운다', () => {
    expect(toBasicInfoDraft(raw({ form: { ...FORM, department: '없는학과' } }), NOW)?.form.department).toBe('');
  });

  it('지울 시각은 남긴 값 대신 인증 진행으로 다시 계산한다', () => {
    expect(toBasicInfoDraft(raw({ expiresAt: NOW + 999_999 }), NOW)?.expiresAt).toBe(CHALLENGE.expiresAt);
  });
});

describe('basicInfoDraftStorage', () => {
  const KEY = 'irummate.basicInfoDraft.u-1';

  beforeEach(() => window.localStorage.clear());

  it('남긴 값을 같은 사용자가 읽는다', () => {
    const draft = toBasicInfoDraft(raw(), NOW)!;
    basicInfoDraftStorage.write('u-1', draft);
    expect(window.localStorage.getItem(KEY)).not.toBeNull();
    expect(basicInfoDraftStorage.read('u-1', NOW)).toEqual(draft);
  });

  it('다른 사용자는 읽지 못하고, 그 사용자의 값도 지우지 않는다', () => {
    basicInfoDraftStorage.write('u-1', toBasicInfoDraft(raw(), NOW)!);
    expect(basicInfoDraftStorage.read('u-2', NOW)).toBeNull();
    expect(window.localStorage.getItem(KEY)).not.toBeNull();
  });

  it.each([
    ['기한이 지남', JSON.stringify(raw({ verification: { ...AWAITING, challenge: { ...CHALLENGE, expiresAt: NOW } } }))],
    ['JSON이 깨짐', '{'],
  ])('쓸 수 없는 값은 읽으면서 지운다: %s', (_, text) => {
    window.localStorage.setItem(KEY, text);
    expect(basicInfoDraftStorage.read('u-1', NOW)).toBeNull();
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});
