// 전화번호 문자 인증 상태(서버 docs/phone-verification-app-integration.md, OCTOMO).
// 사용자가 자기 휴대폰에서 서버가 준 받는 번호로 서버가 준 본문을 보내면, 서버가 그 번호에서 문자가 왔는지 확인한다.
// 화면은 toPhoneVerificationView가 돌려준 값만 보고 그린다.
import type { AppError } from '@shared/api';

// 서버가 만료 시각을 주지 않거나 읽을 수 없을 때 쓰는 값(서버 기준 5분)
export const PHONE_VERIFICATION_DEFAULT_TTL_MS = 5 * 60 * 1000;
// 같은 인증 요청은 5초 간격으로만 확인할 수 있다(서버 CHECK_COOLDOWN).
export const PHONE_VERIFICATION_CHECK_COOLDOWN_MS = 5 * 1000;
// 같은 인증 요청은 5번까지 확인할 수 있다(서버 MAX_CHECKS). 넘으면 서버가 EXPIRED를 준다.
export const PHONE_VERIFICATION_MAX_CHECKS = 5;

// 서버 확인 결과(ConfirmResponse.status)
export type PhoneVerificationStatus = 'PENDING' | 'VERIFIED' | 'EXPIRED';
// 앱이 받은 확인 결과. 서버가 모르는 값을 보내면 UNKNOWN이다(문자가 안 왔다는 뜻이 아니다).
export type PhoneVerificationConfirmResult = PhoneVerificationStatus | 'UNKNOWN';
// 확인을 부른 곳: 문자 앱에서 돌아와 자동으로(return), 사용자가 인증 확인을 눌러서(button)
export type PhoneVerificationCheckTrigger = 'return' | 'button';
// 저장이 거절된 까닭(invalidate)
export type PhoneVerificationInvalidReason = 'required' | 'phoneInUse';

// 서버 오류 코드(ErrorCode)
export const PHONE_VERIFICATION_ERROR_CODES = {
  // 기본 정보 저장: 인증하지 않았거나, 만료됐거나, 인증한 번호와 저장할 번호가 다름(403)
  required: 'PHONE_VERIFICATION_REQUIRED',
  // 발급 60초 제한·확인 5초 간격(429)
  rateLimit: 'PHONE_VERIFICATION_RATE_LIMIT',
  // 인증을 잠시 쓸 수 없음(503)
  unavailable: 'PHONE_VERIFICATION_UNAVAILABLE',
  // 다른 계정이 이미 저장한 번호(409). 인증 시작과 기본 정보 저장 모두에서 온다.
  phoneInUse: 'PHONE_NUMBER_ALREADY_IN_USE',
} as const;

export const PHONE_VERIFICATION_MESSAGES = {
  guide: '문자를 보낸 뒤 인증 확인을 눌러주세요',
  keepBody: '내용을 바꾸지 말고 그대로 보내 주세요.',
  // PENDING: 문자 앱에서 돌아오자마자 자동 확인(보낸 직후라 아직 도착 전일 수 있음)
  pendingAfterReturn: '아직 문자가 도착하지 않았어요. 보냈다면 잠시 뒤 인증 확인을 눌러 주세요.',
  // PENDING: 사용자가 인증 확인을 누름
  pending: '아직 문자를 확인하지 못했어요. 입력한 번호의 휴대폰에서 내용 그대로 보냈는지 확인한 뒤 다시 눌러 주세요.',
  // PENDING: 확인이 한 번 남음(자동·버튼 모두)
  pendingLastCheck: '아직 문자를 확인하지 못했어요. 내용 그대로 보냈는지 확인한 뒤 눌러 주세요.',
  // PENDING: 확인을 모두 씀. 다음 확인은 서버가 EXPIRED를 주므로 처음부터 다시 하게 한다.
  checksUsedUp: '확인 횟수를 모두 썼어요. 문자로 인증을 다시 해 주세요.',
  // 서버가 모르는 결과 값을 보냄
  unknownResult: '인증 결과를 알 수 없어요. 잠시 후 다시 눌러 주세요.',
  verified: '전화번호 인증을 마쳤습니다.',
  expired: '인증 시간이 지났습니다. 문자로 인증을 다시 해 주세요.',
  confirmRateLimit: '잠시 후 다시 눌러 주세요.',
  startRateLimit: '잠시 후 다시 시도해 주세요.',
  unavailable: '지금은 전화번호 인증을 할 수 없어요. 잠시 후 다시 시도해 주세요.',
  startFailed: '인증을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.',
  confirmFailed: '인증을 확인하지 못했어요. 잠시 후 다시 눌러 주세요.',
  required: '전화번호 인증을 다시 해 주세요.',
  phoneInUse: '이미 가입에 사용된 전화번호입니다.',
} as const;

// 인증 시작 응답(서버 Challenge). expiresAt은 ms로 바꿔 둔다.
export interface PhoneVerificationChallenge {
  verificationId: string;
  recipient: string;
  messageBody: string;
  expiresAt: number;
}

export interface PhoneVerificationMessage {
  tone: 'success' | 'error' | 'info';
  text: string;
}

// 기록해 두는 값. 남은 시간·만료·확인 대기는 지금 시각으로 그때그때 계산한다(toPhoneVerificationView).
export interface PhoneVerificationState {
  // 인증을 시작했거나(시작하는 중) 마친 번호. 입력칸 번호가 이와 다르면 처음 상태로 보인다.
  target: string | null;
  step: 'idle' | 'starting' | 'awaiting' | 'confirming' | 'verified';
  challenge: PhoneVerificationChallenge | null;
  // 마지막으로 확인을 요청한 시각(ms). 5초 간격을 지킨다.
  lastCheckedAt: number | null;
  // 이 인증 요청으로 서버가 결과를 돌려준 확인 횟수. 실패한 요청은 서버가 셌는지 알 수 없어 세지 않는다.
  checkCount: number;
  // 전화번호 칸 아래 문구(시작 실패·인증 완료·만료)
  phoneMessage: PhoneVerificationMessage | null;
  // 안내 카드 안 문구(확인 결과)
  guideMessage: PhoneVerificationMessage | null;
}

export const INITIAL_PHONE_VERIFICATION: PhoneVerificationState = {
  target: null,
  step: 'idle',
  challenge: null,
  lastCheckedAt: null,
  checkCount: 0,
  phoneMessage: null,
  guideMessage: null,
};

export type PhoneVerificationEvent =
  | { type: 'startBegin'; phoneNumber: string }
  | { type: 'startSuccess'; phoneNumber: string; challenge: PhoneVerificationChallenge }
  | { type: 'startFailure'; phoneNumber: string; message: string }
  | { type: 'confirmBegin'; phoneNumber: string; at: number }
  | {
      type: 'confirmResult';
      phoneNumber: string;
      status: PhoneVerificationConfirmResult;
      trigger: PhoneVerificationCheckTrigger;
    }
  | { type: 'confirmFailure'; phoneNumber: string; message: string }
  // 저장이 거절됨: 완료 표시와 인증 ID를 지운다. 번호를 고치면 문구도 사라진다.
  // required: 403 PHONE_VERIFICATION_REQUIRED(다시 인증), phoneInUse: 409 PHONE_NUMBER_ALREADY_IN_USE(다른 번호로 바꿔야 함)
  | { type: 'invalidate'; phoneNumber: string; reason?: PhoneVerificationInvalidReason }
  // 저장 성공: 인증 ID는 서버에서 한 번만 쓰이므로 지운다.
  | { type: 'clear' };

const error = (text: string): PhoneVerificationMessage => ({ tone: 'error', text });
const success = (text: string): PhoneVerificationMessage => ({ tone: 'success', text });
const info = (text: string): PhoneVerificationMessage => ({ tone: 'info', text });

function idleWith(target: string, phoneMessage: PhoneVerificationMessage): PhoneVerificationState {
  return { ...INITIAL_PHONE_VERIFICATION, target, phoneMessage };
}

// 확인 결과 문구 뒤에 남은 확인 횟수를 붙인다: "… (남은 횟수: 3/5)"
export function withRemainingChecks(text: string, checkCount: number): string {
  const remaining = Math.max(0, PHONE_VERIFICATION_MAX_CHECKS - checkCount);
  return `${text} (남은 횟수: ${remaining}/${PHONE_VERIFICATION_MAX_CHECKS})`;
}

// PENDING 문구: 남은 확인 횟수가 먼저, 그다음은 확인을 부른 곳으로 나눈다.
function pendingMessage(checkCount: number, trigger: PhoneVerificationCheckTrigger): string {
  if (checkCount === PHONE_VERIFICATION_MAX_CHECKS - 1) return PHONE_VERIFICATION_MESSAGES.pendingLastCheck;
  return trigger === 'return' ? PHONE_VERIFICATION_MESSAGES.pendingAfterReturn : PHONE_VERIFICATION_MESSAGES.pending;
}

export function phoneVerificationReducer(
  state: PhoneVerificationState,
  event: PhoneVerificationEvent,
): PhoneVerificationState {
  if (event.type === 'clear') return INITIAL_PHONE_VERIFICATION;
  // 시작은 새 번호로도 할 수 있다. 같은 번호의 살아 있는 요청은 실패해도 그대로 쓸 수 있게 남긴다.
  if (event.type === 'startBegin') {
    const same = state.target === event.phoneNumber;
    return {
      ...INITIAL_PHONE_VERIFICATION,
      target: event.phoneNumber,
      step: 'starting',
      challenge: same ? state.challenge : null,
      checkCount: same ? state.checkCount : 0,
    };
  }
  // 그 밖의 결과는 지금 기록된 번호에 대한 것일 때만 받는다. 요청 중 번호가 바뀌었으면 늦게 온 응답은 버린다.
  if (event.phoneNumber !== state.target) return state;
  switch (event.type) {
    case 'startSuccess':
      if (state.step !== 'starting') return state;
      return {
        ...state,
        step: 'awaiting',
        challenge: event.challenge,
        lastCheckedAt: null,
        // 서버는 같은 번호의 살아 있는 요청을 다시 준다. 그 요청의 확인 횟수는 이어진다.
        checkCount: state.challenge?.verificationId === event.challenge.verificationId ? state.checkCount : 0,
        phoneMessage: null,
        guideMessage: null,
      };
    case 'startFailure':
      if (state.step !== 'starting') return state;
      return { ...state, step: state.challenge ? 'awaiting' : 'idle', phoneMessage: error(event.message) };
    case 'confirmBegin':
      if (state.step !== 'awaiting') return state;
      return { ...state, step: 'confirming', lastCheckedAt: event.at, guideMessage: null };
    case 'confirmResult':
      if (state.step !== 'confirming') return state;
      if (event.status === 'VERIFIED') {
        return { ...state, step: 'verified', phoneMessage: success(PHONE_VERIFICATION_MESSAGES.verified), guideMessage: null };
      }
      if (event.status === 'EXPIRED') return idleWith(event.phoneNumber, error(PHONE_VERIFICATION_MESSAGES.expired));
      {
        const checkCount = state.checkCount + 1;
        if (event.status === 'UNKNOWN') {
          const text = withRemainingChecks(PHONE_VERIFICATION_MESSAGES.unknownResult, checkCount);
          return { ...state, step: 'awaiting', checkCount, guideMessage: error(text) };
        }
        if (checkCount >= PHONE_VERIFICATION_MAX_CHECKS) {
          return idleWith(event.phoneNumber, error(PHONE_VERIFICATION_MESSAGES.checksUsedUp));
        }
        const text = withRemainingChecks(pendingMessage(checkCount, event.trigger), checkCount);
        return { ...state, step: 'awaiting', checkCount, guideMessage: info(text) };
      }
    case 'confirmFailure':
      if (state.step !== 'confirming') return state;
      return { ...state, step: 'awaiting', guideMessage: error(event.message) };
    case 'invalidate':
      return idleWith(event.phoneNumber, error(PHONE_VERIFICATION_MESSAGES[event.reason ?? 'required']));
  }
}

export type PhoneVerificationStep = 'idle' | 'starting' | 'awaiting' | 'confirming' | 'expired' | 'verified';

export interface PhoneVerificationView {
  step: PhoneVerificationStep;
  // 인증을 마친 번호이거나, 고치러 왔는데 저장된 번호 그대로라 인증이 필요 없음
  ready: boolean;
  // 기본 정보 저장에 함께 보낼 인증 ID. 저장된 번호 그대로면 null(번호를 보내지 않는다).
  verificationId: string | null;
  // 문자 보내기 안내 카드(받는 번호·본문·확인 버튼)에 쓸 값. 카드를 닫을 때는 null.
  challenge: PhoneVerificationChallenge | null;
  // 남은 시간(초). 카드를 보일 때만 있다.
  remainingSeconds: number | null;
  startLabel: '문자로 인증' | '인증 완료';
  canStart: boolean;
  canConfirm: boolean;
  phoneMessage: PhoneVerificationMessage | null;
  guideMessage: PhoneVerificationMessage | null;
}

export interface PhoneVerificationViewInput {
  state: PhoneVerificationState;
  // 지금 전화번호 칸 값
  phoneNumber: string;
  // 서버에 저장된 번호(가입 중 기본 정보를 고치러 온 경우). 같은 번호면 다시 인증하지 않는다.
  savedPhoneNumber: string | null;
  // 지금 시각(ms)
  now: number;
}

const PHONE_PATTERN = /^010-\d{4}-\d{4}$/;

export function isPhoneNumberComplete(phoneNumber: string): boolean {
  return PHONE_PATTERN.test(phoneNumber);
}

// 지금 확인을 요청해도 되는지. 시각을 받아 화면과 자동 확인(앱 복귀) 모두 같은 규칙을 쓴다.
export function canConfirmAt(state: PhoneVerificationState, phoneNumber: string, now: number): boolean {
  if (state.target !== phoneNumber || state.step !== 'awaiting' || !state.challenge) return false;
  if (now >= state.challenge.expiresAt) return false;
  return state.lastCheckedAt === null || now - state.lastCheckedAt >= PHONE_VERIFICATION_CHECK_COOLDOWN_MS;
}

export function toPhoneVerificationView({
  state,
  phoneNumber,
  savedPhoneNumber,
  now,
}: PhoneVerificationViewInput): PhoneVerificationView {
  // 저장된 번호 그대로면 인증이 끝난 것으로 본다(문구는 띄우지 않는다).
  if (savedPhoneNumber !== null && phoneNumber === savedPhoneNumber) {
    return {
      step: 'verified',
      ready: true,
      verificationId: null,
      challenge: null,
      remainingSeconds: null,
      startLabel: '인증 완료',
      canStart: false,
      canConfirm: false,
      phoneMessage: null,
      guideMessage: null,
    };
  }
  // 입력칸 번호가 기록된 번호와 다르면(번호를 고쳤으면) 처음 상태다.
  const current = state.target === phoneNumber ? state : INITIAL_PHONE_VERIFICATION;
  const challenge = current.challenge;
  const timeUp = challenge !== null && now >= challenge.expiresAt;
  const verified = current.step === 'verified';
  let step: PhoneVerificationStep = current.step;
  if (!verified && timeUp && current.step !== 'starting') step = 'expired';

  const cardOpen = step === 'awaiting' || step === 'confirming' || (step === 'starting' && challenge !== null && !timeUp);
  return {
    step,
    ready: verified,
    verificationId: verified && challenge ? challenge.verificationId : null,
    challenge: cardOpen ? challenge : null,
    remainingSeconds: cardOpen && challenge ? Math.ceil((challenge.expiresAt - now) / 1000) : null,
    startLabel: verified ? '인증 완료' : '문자로 인증',
    canStart: isPhoneNumberComplete(phoneNumber) && (step === 'idle' || step === 'expired'),
    canConfirm: canConfirmAt(current, phoneNumber, now),
    // 시간이 지나면 만료 문구. 다시 시작하다 실패했으면 그 문구를 먼저 보인다.
    phoneMessage: current.phoneMessage ?? (step === 'expired' ? error(PHONE_VERIFICATION_MESSAGES.expired) : null),
    guideMessage: current.guideMessage,
  };
}

// 남은 시간 표시: 299초 → "4:59"
export function formatRemainingTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

// 서버 만료 시각(ISO 문자열) → ms. 읽을 수 없으면 지금부터 5분으로 본다.
export function parseExpiresAt(value: unknown, now: number): number {
  const parsed = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : now + PHONE_VERIFICATION_DEFAULT_TTL_MS;
}

// 시작 실패 → 전화번호 칸 아래 문구
export function toStartErrorMessage(caught: AppError): string {
  if (caught.code === PHONE_VERIFICATION_ERROR_CODES.phoneInUse) return PHONE_VERIFICATION_MESSAGES.phoneInUse;
  if (caught.code === PHONE_VERIFICATION_ERROR_CODES.rateLimit || caught.status === 429) {
    return PHONE_VERIFICATION_MESSAGES.startRateLimit;
  }
  if (caught.code === PHONE_VERIFICATION_ERROR_CODES.unavailable || caught.status === 503) {
    return PHONE_VERIFICATION_MESSAGES.unavailable;
  }
  return PHONE_VERIFICATION_MESSAGES.startFailed;
}

// 확인 실패 → 안내 카드 문구
export function toConfirmErrorMessage(caught: AppError): string {
  if (caught.code === PHONE_VERIFICATION_ERROR_CODES.rateLimit || caught.status === 429) {
    return PHONE_VERIFICATION_MESSAGES.confirmRateLimit;
  }
  if (caught.code === PHONE_VERIFICATION_ERROR_CODES.unavailable || caught.status === 503) {
    return PHONE_VERIFICATION_MESSAGES.unavailable;
  }
  return PHONE_VERIFICATION_MESSAGES.confirmFailed;
}
