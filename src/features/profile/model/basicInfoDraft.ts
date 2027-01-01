// 기본 정보 임시 저장(ADR 0029 결정 11).
// 문자 앱에 다녀오는 사이 기기 메모리가 부족하면 Android가 앱을 끝내고, 돌아오면 앱이 처음부터 다시 열린다.
// 그러면 메모리에만 있던 입력값과 인증 진행이 사라지므로, 인증을 시작한 뒤에만 이 기기에 잠깐 남긴다.
// - 인증 대기 중: 인증 요청이 끝나는 시각(서버 기준 5분)까지
// - 인증 완료: 인증한 때부터 서버가 저장을 받아 주는 10분까지
// 지우는 때: 저장 성공, 전화번호를 인증한 번호와 다르게 고침, 기한이 됨(화면이 열려 있으면 그 시각에, 앱이 닫혀 있었으면 다음 실행 때),
// 로그아웃·탈퇴(shared/config의 clearUserInputStorage).
// 전화번호·학번이 들어가므로 로그에 남기지 않는다. 토큰은 두지 않는다.
import { USER_INPUT_STORAGE_PREFIXES } from '@shared/config/deviceStorage';

import { isDepartment } from '../config/departments';
import type { BasicInfoForm } from './basicInfoSchema';
import {
  INITIAL_PHONE_VERIFICATION,
  PHONE_VERIFICATION_MAX_CHECKS,
  PHONE_VERIFICATION_MESSAGES,
  type PhoneVerificationChallenge,
  type PhoneVerificationMessage,
  type PhoneVerificationState,
} from './phoneVerification';

// 인증한 뒤 서버가 기본 정보 저장을 받아 주는 시간(서버 save window 10분)
export const PHONE_VERIFICATION_SAVE_WINDOW_MS = 10 * 60 * 1000;

// 기기에 남기는 인증 진행. 화면 문구는 남기지 않고 복원할 때 다시 만든다.
export interface StoredPhoneVerification {
  step: 'awaiting' | 'verified';
  target: string;
  challenge: PhoneVerificationChallenge;
  lastCheckedAt: number | null;
  checkCount: number;
}

// 키는 접두어 + 사용자 id라서 값 안에 사용자 id를 두지 않는다.
export interface BasicInfoDraft {
  // 이 값을 지울 시각(ms). 앱을 시작할 때 정리하는 함수(shared/config)가 이 칸만 읽는다.
  expiresAt: number;
  form: BasicInfoForm;
  verification: StoredPhoneVerification;
}

function storageKey(userId: string): string {
  return `${USER_INPUT_STORAGE_PREFIXES.basicInfoDraft}${userId}`;
}

// 인증 상태 → 기기에 남길 값. 인증을 시작하기 전(받은 본문이 없음)이거나,
// 전화번호 칸이 인증한 번호와 다르면(화면도 처음 상태로 보인다) 남기지 않는다.
// 확인 요청 중이던 상태는 응답을 받지 못한 것이므로 대기로 남긴다.
export function toStoredPhoneVerification(
  state: PhoneVerificationState,
  phoneNumber: string,
): StoredPhoneVerification | null {
  if (!state.challenge || !state.target || state.target !== phoneNumber) return null;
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
  const phoneMessage: PhoneVerificationMessage | null =
    stored.step === 'verified' ? { tone: 'success', text: PHONE_VERIFICATION_MESSAGES.verified } : null;
  return { ...INITIAL_PHONE_VERIFICATION, ...stored, phoneMessage };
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

// 서버가 결과를 돌려준 확인 횟수. 모두 쓴 요청은 되살릴 까닭이 없다.
function isCheckCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < PHONE_VERIFICATION_MAX_CHECKS;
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
  if (!isCheckCount(checkCount)) return null;
  return { step, target, challenge, lastCheckedAt, checkCount };
}

// 기기에서 읽은 값을 검사한다. 모양이 다르거나 기한이 지났으면 null이다.
// 기한은 남긴 expiresAt 대신 인증 진행으로 다시 계산한다.
export function toBasicInfoDraft(raw: unknown, now: number): BasicInfoDraft | null {
  if (!isRecord(raw)) return null;
  const form = toForm(raw.form);
  const verification = toVerification(raw.verification);
  if (!form || !verification) return null;
  const expiresAt = draftExpiresAt(verification);
  return now < expiresAt ? { expiresAt, form, verification } : null;
}

// 저장소를 쓸 수 없으면(사생활 보호 모드 등) 임시 저장 없이 전과 같이 동작하므로 오류는 무시한다.
export const basicInfoDraftStorage = {
  // 이 사용자의 살아 있는 값만 돌려준다. 쓸 수 없는 값은 읽으면서 지운다.
  read(userId: string, now: number): BasicInfoDraft | null {
    try {
      const text = window.localStorage.getItem(storageKey(userId));
      const draft = text === null ? null : toBasicInfoDraft(JSON.parse(text) as unknown, now);
      if (!draft) basicInfoDraftStorage.clear(userId);
      return draft;
    } catch {
      basicInfoDraftStorage.clear(userId);
      return null;
    }
  },
  write(userId: string, draft: BasicInfoDraft): void {
    try {
      window.localStorage.setItem(storageKey(userId), JSON.stringify(draft));
    } catch {
      // 남기지 못하면 앱이 끝났을 때 처음부터 다시 입력한다.
    }
  },
  clear(userId: string): void {
    try {
      window.localStorage.removeItem(storageKey(userId));
    } catch {
      // 지울 수 없으면 지울 것도 없다.
    }
  },
};
