// 기본 정보 임시 저장(ADR 0029 결정 11).
// 문자 앱에 다녀오는 사이 기기 메모리가 부족하면 Android가 앱을 끝내고, 돌아오면 앱이 처음부터 다시 열린다.
// 그러면 메모리에만 있던 입력값과 인증 진행이 사라지므로, 인증을 시작한 뒤에만 이 기기에 잠깐 남긴다.
// - 인증 대기 중: 인증 요청이 끝나는 시각(서버 기준 5분)까지
// - 인증 완료: 인증한 때부터 서버가 저장을 받아 주는 10분까지
// 저장에 성공하거나 탈퇴하면 지운다. 기한이 지났거나 다른 사용자의 값이면 읽을 때 지운다.
// 기본 정보를 저장하기 전까지는 가입 단계 가드가 늘 이 화면으로 보내므로, 남은 값은 다음에 화면을 열 때 지워진다.
// 전화번호·학번이 들어가므로 로그에 남기지 않는다. 토큰은 두지 않는다.
import { isDepartment } from '../config/departments';
import type { BasicInfoForm } from './basicInfoSchema';
import {
  INITIAL_PHONE_VERIFICATION,
  PHONE_VERIFICATION_MAX_CHECKS,
  PHONE_VERIFICATION_MESSAGES,
  type PhoneVerificationChallenge,
  type PhoneVerificationState,
} from './phoneVerification';

// 인증한 뒤 서버가 기본 정보 저장을 받아 주는 시간(서버 save window 10분)
export const PHONE_VERIFICATION_SAVE_WINDOW_MS = 10 * 60 * 1000;

const STORAGE_KEY = 'irummate.basicInfoDraft';
const VERSION = 1;

// 기기에 남기는 인증 진행. 화면 문구는 남기지 않고 복원할 때 다시 만든다.
export interface StoredPhoneVerification {
  step: 'awaiting' | 'verified';
  target: string;
  challenge: PhoneVerificationChallenge;
  lastCheckedAt: number | null;
  checkCount: number;
}

export interface BasicInfoDraft {
  userId: string;
  form: BasicInfoForm;
  verification: StoredPhoneVerification;
}

// 인증 상태 → 기기에 남길 값. 인증을 시작하기 전(받은 본문이 없음)이면 남기지 않는다.
// 확인 요청 중이던 상태는 응답을 받지 못한 것이므로 대기로 남긴다.
export function toStoredPhoneVerification(state: PhoneVerificationState): StoredPhoneVerification | null {
  if (!state.challenge || !state.target) return null;
  if (state.step !== 'awaiting' && state.step !== 'confirming' && state.step !== 'verified') return null;
  return {
    step: state.step === 'verified' ? 'verified' : 'awaiting',
    target: state.target,
    challenge: state.challenge,
    lastCheckedAt: state.lastCheckedAt,
    checkCount: state.checkCount,
  };
}

// 기기에 남긴 값 → 인증 상태. 완료였으면 완료 문구를 다시 붙인다.
export function toRestoredPhoneVerification(stored: StoredPhoneVerification): PhoneVerificationState {
  return {
    ...INITIAL_PHONE_VERIFICATION,
    target: stored.target,
    step: stored.step,
    challenge: stored.challenge,
    lastCheckedAt: stored.lastCheckedAt,
    checkCount: stored.checkCount,
    phoneMessage:
      stored.step === 'verified' ? { tone: 'success', text: PHONE_VERIFICATION_MESSAGES.verified } : null,
  };
}

// 이 값을 지울 시각(ms)
export function draftExpiresAt(verification: StoredPhoneVerification): number {
  if (verification.step === 'verified') {
    // 인증 시각은 마지막 확인 요청 시각이다. 없으면 기한을 알 수 없으므로 바로 지운다.
    return verification.lastCheckedAt === null ? 0 : verification.lastCheckedAt + PHONE_VERIFICATION_SAVE_WINDOW_MS;
  }
  return verification.challenge.expiresAt;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function toForm(raw: unknown): BasicInfoForm | null {
  if (!isRecord(raw)) return null;
  const { realName, age, gender, phoneNumber, studentId, department } = raw;
  if (typeof realName !== 'string' || typeof age !== 'string' || typeof phoneNumber !== 'string') return null;
  if (typeof studentId !== 'string' || typeof department !== 'string') return null;
  if (gender !== null && gender !== 'MALE' && gender !== 'FEMALE') return null;
  // 학과 목록이 바뀌어 없는 학과가 됐으면 그 칸만 비운다.
  return { realName, age, gender, phoneNumber, studentId, department: isDepartment(department) ? department : '' };
}

function toChallenge(raw: unknown): PhoneVerificationChallenge | null {
  if (!isRecord(raw)) return null;
  const { verificationId, recipient, messageBody, expiresAt } = raw;
  if (typeof verificationId !== 'string' || verificationId === '') return null;
  if (typeof recipient !== 'string' || typeof messageBody !== 'string' || !isFiniteNumber(expiresAt)) return null;
  return { verificationId, recipient, messageBody, expiresAt };
}

function toVerification(raw: unknown): StoredPhoneVerification | null {
  if (!isRecord(raw)) return null;
  const { step, target, lastCheckedAt, checkCount } = raw;
  const challenge = toChallenge(raw.challenge);
  if (step !== 'awaiting' && step !== 'verified') return null;
  if (typeof target !== 'string' || target === '' || !challenge) return null;
  if (lastCheckedAt !== null && !isFiniteNumber(lastCheckedAt)) return null;
  if (!Number.isInteger(checkCount) || (checkCount as number) < 0) return null;
  if ((checkCount as number) >= PHONE_VERIFICATION_MAX_CHECKS) return null;
  return { step, target, challenge, lastCheckedAt, checkCount: checkCount as number };
}

// 기기에서 읽은 값을 검사한다. 모양이 다르거나, 다른 사용자의 값이거나, 기한이 지났으면 null이다.
export function toBasicInfoDraft(raw: unknown, userId: string, now: number): BasicInfoDraft | null {
  if (!isRecord(raw) || raw.version !== VERSION || raw.userId !== userId) return null;
  const form = toForm(raw.form);
  const verification = toVerification(raw.verification);
  if (!form || !verification || now >= draftExpiresAt(verification)) return null;
  return { userId, form, verification };
}

function readRaw(): unknown {
  const text = window.localStorage.getItem(STORAGE_KEY);
  return text === null ? null : (JSON.parse(text) as unknown);
}

// 저장소를 쓸 수 없으면(사생활 보호 모드 등) 임시 저장 없이 전과 같이 동작하므로 오류는 무시한다.
export const basicInfoDraftStorage = {
  // 이 사용자의 살아 있는 값만 돌려준다. 쓸 수 없는 값은 읽으면서 지운다.
  read(userId: string, now: number): BasicInfoDraft | null {
    try {
      const draft = toBasicInfoDraft(readRaw(), userId, now);
      if (!draft) window.localStorage.removeItem(STORAGE_KEY);
      return draft;
    } catch {
      basicInfoDraftStorage.clear();
      return null;
    }
  },
  write(draft: BasicInfoDraft): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, ...draft }));
    } catch {
      // 남기지 못하면 앱이 끝났을 때 처음부터 다시 입력한다.
    }
  },
  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // 지울 수 없으면 지울 것도 없다.
    }
  },
};
