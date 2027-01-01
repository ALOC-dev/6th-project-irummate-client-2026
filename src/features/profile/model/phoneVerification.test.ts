import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import {
  canConfirmAt,
  formatRemainingTime,
  INITIAL_PHONE_VERIFICATION,
  PHONE_VERIFICATION_DEFAULT_TTL_MS,
  PHONE_VERIFICATION_MESSAGES as M,
  parseExpiresAt,
  phoneVerificationReducer,
  toConfirmErrorMessage,
  toPhoneVerificationView,
  toStartErrorMessage,
  type PhoneVerificationChallenge,
  type PhoneVerificationCheckTrigger,
  type PhoneVerificationConfirmResult,
  type PhoneVerificationEvent,
  type PhoneVerificationState,
  type PhoneVerificationViewInput,
} from './phoneVerification';

const PHONE = '010-1234-5678';
const OTHER = '010-2222-3333';
const NOW = 1_000_000;
const challenge: PhoneVerificationChallenge = {
  verificationId: 'id-1',
  recipient: '1666-3538',
  messageBody: '이룸매이트 abc',
  expiresAt: NOW + 300_000,
};

function run(events: PhoneVerificationEvent[], from: PhoneVerificationState = INITIAL_PHONE_VERIFICATION) {
  return events.reduce(phoneVerificationReducer, from);
}

const awaiting = run([
  { type: 'startBegin', phoneNumber: PHONE },
  { type: 'startSuccess', phoneNumber: PHONE, challenge },
]);

function confirmed(
  status: PhoneVerificationConfirmResult,
  { at = NOW, trigger = 'button', from = awaiting }: { at?: number; trigger?: PhoneVerificationCheckTrigger; from?: PhoneVerificationState } = {},
) {
  return run(
    [
      { type: 'confirmBegin', phoneNumber: PHONE, at },
      { type: 'confirmResult', phoneNumber: PHONE, status, trigger },
    ],
    from,
  );
}

const info = (text: string) => ({ tone: 'info', text }) as const;

// PENDING을 n번 받은 상태(모두 버튼으로 확인)
function pendingTimes(count: number) {
  let state = awaiting;
  for (let index = 0; index < count; index += 1) {
    state = confirmed('PENDING', { at: NOW + index * 5_000, from: state });
  }
  return state;
}

function view(state: PhoneVerificationState, input: Partial<Omit<PhoneVerificationViewInput, 'state'>> = {}) {
  return toPhoneVerificationView({ state, phoneNumber: PHONE, savedPhoneNumber: null, now: NOW, ...input });
}

describe('phoneVerificationReducer', () => {
  it('시작에 성공하면 받은 정보로 문자 보내기를 기다린다', () => {
    expect(awaiting).toMatchObject({ target: PHONE, step: 'awaiting', challenge, phoneMessage: null });
  });

  it('요청 중 다른 번호로 시작했으면 이전 번호의 늦은 응답은 버린다', () => {
    const state = run([
      { type: 'startBegin', phoneNumber: PHONE },
      { type: 'startBegin', phoneNumber: OTHER },
    ]);
    expect(phoneVerificationReducer(state, { type: 'startSuccess', phoneNumber: PHONE, challenge })).toBe(state);
  });

  it('시작 실패: 처음이면 대기로, 같은 번호의 기존 요청이 있으면 그 정보를 유지한다', () => {
    const first = run([
      { type: 'startBegin', phoneNumber: PHONE },
      { type: 'startFailure', phoneNumber: PHONE, message: M.startFailed },
    ]);
    expect(first).toMatchObject({ step: 'idle', challenge: null, phoneMessage: { tone: 'error', text: M.startFailed } });

    const again = run(
      [
        { type: 'startBegin', phoneNumber: PHONE },
        { type: 'startFailure', phoneNumber: PHONE, message: M.startRateLimit },
      ],
      awaiting,
    );
    expect(again).toMatchObject({ step: 'awaiting', challenge });
  });

  it.each([
    { status: 'VERIFIED', expected: { step: 'verified', phoneMessage: { tone: 'success', text: M.verified } } },
    { status: 'PENDING', expected: { step: 'awaiting', guideMessage: { tone: 'info', text: `${M.pending} (남은 횟수: 4/5)` } } },
    { status: 'EXPIRED', expected: { step: 'idle', challenge: null, phoneMessage: { tone: 'error', text: M.expired } } },
  ] as const)('확인 결과 $status', ({ status, expected }) => {
    expect(confirmed(status)).toMatchObject(expected);
  });

  // [이름, 상태, 확인 횟수, 카드 안 문구]
  it.each([
    ['문자 앱에서 돌아와 자동 확인(첫 확인)', () => confirmed('PENDING', { trigger: 'return' }), 1, info(`${M.pendingAfterReturn} (남은 횟수: 4/5)`)],
    ['인증 확인을 누름', () => confirmed('PENDING'), 1, info(`${M.pending} (남은 횟수: 4/5)`)],
    ['확인이 한 번 남음(버튼)', () => pendingTimes(4), 4, info(`${M.pendingLastCheck} (남은 횟수: 1/5)`)],
    [
      '확인이 한 번 남음(자동 확인이어도 남은 횟수 문구가 먼저)',
      () => confirmed('PENDING', { at: NOW + 15_000, trigger: 'return', from: pendingTimes(3) }),
      4,
      info(`${M.pendingLastCheck} (남은 횟수: 1/5)`),
    ],
    ['서버가 모르는 결과 값', () => confirmed('UNKNOWN'), 1, { tone: 'error', text: `${M.unknownResult} (남은 횟수: 4/5)` }],
  ] as const)('PENDING 문구 나누기: %s', (_name, state, checkCount, guideMessage) => {
    expect(state()).toMatchObject({ step: 'awaiting', checkCount, guideMessage });
  });

  it('확인을 모두 쓰면 카드를 닫고 처음부터 다시 하게 한다', () => {
    expect(pendingTimes(5)).toMatchObject({ step: 'idle', challenge: null, phoneMessage: { tone: 'error', text: M.checksUsedUp } });
  });

  it('같은 번호로 다시 시작해 서버가 같은 요청을 주면 확인 횟수를 이어 가고, 새 요청이면 0부터', () => {
    const restart = (next: PhoneVerificationChallenge) =>
      run(
        [
          { type: 'startBegin', phoneNumber: PHONE },
          { type: 'startSuccess', phoneNumber: PHONE, challenge: next },
        ],
        pendingTimes(2),
      );
    expect(restart(challenge).checkCount).toBe(2);
    expect(restart({ ...challenge, verificationId: 'id-2' }).checkCount).toBe(0);
  });

  // 확인 횟수는 서버가 셌는지 알 수 없어 늘리지 않는다.
  it('확인 요청이 실패하면 다시 확인할 수 있게 기다림으로 돌아간다', () => {
    const state = run(
      [
        { type: 'confirmBegin', phoneNumber: PHONE, at: NOW },
        { type: 'confirmFailure', phoneNumber: PHONE, message: M.confirmRateLimit },
      ],
      awaiting,
    );
    expect(state).toMatchObject({ step: 'awaiting', lastCheckedAt: NOW, checkCount: 0, guideMessage: { tone: 'error' } });
  });

  it('시작 전에는 확인을 시작하지 않는다', () => {
    expect(phoneVerificationReducer(INITIAL_PHONE_VERIFICATION, { type: 'confirmBegin', phoneNumber: PHONE, at: NOW })).toBe(
      INITIAL_PHONE_VERIFICATION,
    );
  });

  it.each([
    [undefined, M.required],
    ['phoneInUse', M.phoneInUse],
  ] as const)('저장이 거절되면(invalidate, %s) 완료 표시를 지우고 까닭을 안내한다', (reason, text) => {
    const state = phoneVerificationReducer(confirmed('VERIFIED'), { type: 'invalidate', phoneNumber: PHONE, reason });
    expect(state).toMatchObject({ step: 'idle', challenge: null, phoneMessage: { tone: 'error', text } });
  });

  it('저장에 성공하면(clear) 처음 상태로 돌아간다', () => {
    expect(phoneVerificationReducer(confirmed('VERIFIED'), { type: 'clear' })).toEqual(INITIAL_PHONE_VERIFICATION);
  });
});

describe('canConfirmAt', () => {
  it.each([
    { name: '처음 확인', state: awaiting, phone: PHONE, now: NOW, expected: true },
    { name: '5초 안에 다시', state: confirmed('PENDING'), phone: PHONE, now: NOW + 4_999, expected: false },
    { name: '5초 뒤 다시', state: confirmed('PENDING'), phone: PHONE, now: NOW + 5_000, expected: true },
    { name: '만료 뒤', state: awaiting, phone: PHONE, now: challenge.expiresAt, expected: false },
    { name: '번호를 고친 뒤', state: awaiting, phone: OTHER, now: NOW, expected: false },
    { name: '인증 완료 뒤', state: confirmed('VERIFIED'), phone: PHONE, now: NOW + 10_000, expected: false },
  ])('$name', ({ state, phone, now, expected }) => {
    expect(canConfirmAt(state, phone, now)).toBe(expected);
  });
});

describe('toPhoneVerificationView', () => {
  it.each([
    {
      name: '번호 미완성: 인증 버튼 꺼짐',
      state: INITIAL_PHONE_VERIFICATION,
      input: { phoneNumber: '010-1234' },
      expected: { step: 'idle', ready: false, canStart: false, challenge: null, startLabel: '문자로 인증' },
    },
    {
      name: '번호 완성: 인증 버튼 켜짐',
      state: INITIAL_PHONE_VERIFICATION,
      input: {},
      expected: { step: 'idle', canStart: true, challenge: null },
    },
    {
      name: '시작한 뒤: 안내 카드·남은 시간, 다시 시작 버튼은 꺼짐',
      state: awaiting,
      input: {},
      expected: { step: 'awaiting', challenge, remainingSeconds: 300, canStart: false, canConfirm: true },
    },
    {
      name: '확인 직후 5초 동안 인증 확인 꺼짐',
      state: confirmed('PENDING'),
      input: { now: NOW + 1_000 },
      expected: { step: 'awaiting', canConfirm: false, remainingSeconds: 299, guideMessage: { tone: 'info', text: `${M.pending} (남은 횟수: 4/5)` } },
    },
    {
      name: '시간이 지나면 카드를 닫고 만료 문구, 다시 시작 가능',
      state: awaiting,
      input: { now: challenge.expiresAt },
      expected: {
        step: 'expired',
        challenge: null,
        remainingSeconds: null,
        canStart: true,
        canConfirm: false,
        phoneMessage: { tone: 'error', text: M.expired },
      },
    },
    {
      name: '인증 완료: 다음 단계로 갈 수 있고 인증 ID를 준다',
      state: confirmed('VERIFIED'),
      input: { now: challenge.expiresAt + 1 },
      expected: { step: 'verified', ready: true, verificationId: 'id-1', challenge: null, canStart: false, startLabel: '인증 완료' },
    },
    {
      name: '인증 뒤 번호를 고치면 처음 상태',
      state: confirmed('VERIFIED'),
      input: { phoneNumber: OTHER },
      expected: { step: 'idle', ready: false, verificationId: null, canStart: true, phoneMessage: null },
    },
    {
      name: '고치러 왔고 저장된 번호 그대로면 인증 없이 통과(인증 ID 없음)',
      state: INITIAL_PHONE_VERIFICATION,
      input: { savedPhoneNumber: PHONE },
      expected: { ready: true, verificationId: null, canStart: false, phoneMessage: null },
    },
    { name: '고치러 와서 번호를 바꾸면 인증 필요', state: INITIAL_PHONE_VERIFICATION, input: { savedPhoneNumber: OTHER }, expected: { ready: false, canStart: true } },
  ])('$name', ({ state, input, expected }) => {
    expect(view(state, input)).toMatchObject(expected);
  });
});

describe('formatRemainingTime', () => {
  it.each([
    [300, '5:00'], [299, '4:59'], [61, '1:01'], [9, '0:09'], [0, '0:00'], [-3, '0:00'],
  ])('%d초 → %s', (seconds, text) => {
    expect(formatRemainingTime(seconds)).toBe(text);
  });
});

describe('parseExpiresAt', () => {
  it.each([
    ['2027-01-01T07:00:00Z', Date.parse('2027-01-01T07:00:00Z')],
    ['잘못된 값', NOW + PHONE_VERIFICATION_DEFAULT_TTL_MS],
    [undefined, NOW + PHONE_VERIFICATION_DEFAULT_TTL_MS],
  ])('%s', (value, expected) => {
    expect(parseExpiresAt(value, NOW)).toBe(expected);
  });
});

describe('오류 → 문구', () => {
  it.each([
    [{ kind: 'validation', code: 'PHONE_VERIFICATION_RATE_LIMIT', status: 429 }, M.startRateLimit, M.confirmRateLimit],
    [{ kind: 'server', code: 'PHONE_VERIFICATION_UNAVAILABLE', status: 503 }, M.unavailable, M.unavailable],
    [{ kind: 'network' }, M.startFailed, M.confirmFailed],
    [{ kind: 'validation', code: 'PHONE_NUMBER_ALREADY_IN_USE', status: 409 }, M.phoneInUse, M.confirmFailed],
  ] as const)('%o', (init, startMessage, confirmMessage) => {
    expect(toStartErrorMessage(new AppError(init))).toBe(startMessage);
    expect(toConfirmErrorMessage(new AppError(init))).toBe(confirmMessage);
  });
});
