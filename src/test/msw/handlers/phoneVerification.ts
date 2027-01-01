import { http, type HttpHandler } from 'msw';

import { mswAccessToken } from '../fixtures/session';
import { fail, ok } from './envelope';

// 전화번호 문자 인증 핸들러(가짜 서버 기록).
// 서버 PhoneVerificationController·PhoneVerificationService 흉내. 실제 문자는 오가지 않는다.
// 개발 화면에서 바로 확인할 수 있게 기본은 "문자가 도착함"이다. 시험에서 setMswSmsReceived(false)로 바꾼다.

export const MSW_PHONE_VERIFICATION_RECIPIENT = '1666-3538';
// 인증을 잠시 쓸 수 없는 번호(503)
export const MSW_UNAVAILABLE_PHONE_NUMBER = '010-8888-8888';
// 다른 계정이 이미 저장한 번호(409 PHONE_NUMBER_ALREADY_IN_USE)
export const MSW_PHONE_NUMBER_IN_USE = '010-7777-7777';
// 서버와 같은 시간·횟수
export const MSW_PHONE_VERIFICATION_TTL_MS = 5 * 60 * 1000;
export const MSW_PHONE_VERIFICATION_SAVE_WINDOW_MS = 10 * 60 * 1000;
export const MSW_PHONE_VERIFICATION_START_COOLDOWN_MS = 60 * 1000;
export const MSW_PHONE_VERIFICATION_CHECK_COOLDOWN_MS = 5 * 1000;
export const MSW_PHONE_VERIFICATION_MAX_CHECKS = 5;

interface Attempt {
  verificationId: string;
  phoneNumber: string;
  messageBody: string;
  createdAt: number;
  expiresAt: number;
  checkCount: number;
  lastCheckedAt: number | null;
  // 확인에 성공한 뒤 저장할 수 있는 마지막 시각. 확인 전이면 null.
  verifiedUntil: number | null;
}

let attempt: Attempt | null = null;
let smsReceived = true;
let sequence = 0;
const numbersInUse = new Set<string>([normalize(MSW_PHONE_NUMBER_IN_USE)]);

export function resetMswPhoneVerification(): void {
  attempt = null;
  smsReceived = true;
  numbersInUse.clear();
  numbersInUse.add(normalize(MSW_PHONE_NUMBER_IN_USE));
}

// 시험에서 "인증한 뒤 다른 계정이 같은 번호를 먼저 저장함"을 만든다.
export function addMswPhoneNumberInUse(phoneNumber: string): void {
  numbersInUse.add(normalize(phoneNumber));
}

// 다른 계정이 쓰는 번호인지. 서버처럼 숫자만 남겨 비교한다. 기본 정보 저장(profile 핸들러)에서도 쓴다.
export function isMswPhoneNumberInUse(phoneNumber: unknown): boolean {
  return typeof phoneNumber === 'string' && numbersInUse.has(normalize(phoneNumber));
}

// 사용자가 문자를 보냈는지(가짜 OCTOMO 조회 결과)
export function setMswSmsReceived(received: boolean): void {
  smsReceived = received;
}

function normalize(phoneNumber: string): string {
  return phoneNumber.replace(/[^0-9]/g, '');
}

function newAttempt(phoneNumber: string, now: number): Attempt {
  sequence += 1;
  const verificationId = `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`;
  return {
    verificationId,
    phoneNumber: normalize(phoneNumber),
    messageBody: `이룸매이트 msw-${sequence}`,
    createdAt: now,
    expiresAt: now + MSW_PHONE_VERIFICATION_TTL_MS,
    checkCount: 0,
    lastCheckedAt: null,
    verifiedUntil: null,
  };
}

// 시험에서 인증 화면을 거치지 않고 "이 번호를 인증함" 상태로 만든다. 저장에 쓸 인증 ID를 돌려준다.
export function markMswPhoneVerified(phoneNumber: string): string {
  const now = Date.now();
  attempt = { ...newAttempt(phoneNumber, now), verifiedUntil: now + MSW_PHONE_VERIFICATION_SAVE_WINDOW_MS };
  return attempt.verificationId;
}

function findActive(verificationId: unknown, now: number): Attempt | null {
  if (!attempt || attempt.verificationId !== verificationId) return null;
  const until = attempt.verifiedUntil ?? attempt.expiresAt;
  return until > now ? attempt : null;
}

// 기본 정보 저장(POST·번호를 바꾸는 PATCH)에서 부른다. 인증한 번호와 같으면 인증을 한 번 쓰고 true.
// 서버의 인증 필수 설정(PHONE_VERIFICATION_REQUIRED)을 켠 것처럼 동작한다.
export function consumeMswPhoneVerification(phoneNumber: unknown, verificationId: unknown): boolean {
  const active = findActive(verificationId, Date.now());
  if (!active || active.verifiedUntil === null || typeof phoneNumber !== 'string') return false;
  if (active.phoneNumber !== normalize(phoneNumber)) return false;
  attempt = null;
  return true;
}

const PHONE_RULE = /^010(?:\d{8}|-\d{4}-\d{4})$/;

function authorized(request: Request): boolean {
  return request.headers.get('Authorization') === `Bearer ${mswAccessToken}`;
}

function challenge(current: Attempt) {
  return {
    verificationId: current.verificationId,
    recipient: MSW_PHONE_VERIFICATION_RECIPIENT,
    messageBody: current.messageBody,
    expiresAt: new Date(current.expiresAt).toISOString(),
  };
}

export const phoneVerificationHandlers: HttpHandler[] = [
  // 인증 시작. 같은 번호의 유효한 요청이 있으면 그대로 돌려주고, 새 발급은 60초에 한 번.
  http.post('*/api/users/phone-verifications', async ({ request }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    const body = (await request.json()) as { phoneNumber?: unknown };
    if (typeof body.phoneNumber !== 'string' || !PHONE_RULE.test(body.phoneNumber)) {
      return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    }
    // 서버처럼 중복 번호는 OCTOMO 설정 확인(503)보다 먼저 거절한다.
    if (isMswPhoneNumberInUse(body.phoneNumber)) {
      return fail(409, 'PHONE_NUMBER_ALREADY_IN_USE', '이미 가입에 사용된 전화번호입니다.');
    }
    if (body.phoneNumber === MSW_UNAVAILABLE_PHONE_NUMBER) {
      return fail(503, 'PHONE_VERIFICATION_UNAVAILABLE', '현재 휴대폰 번호 인증을 이용할 수 없습니다.');
    }
    const now = Date.now();
    const number = normalize(body.phoneNumber);
    if (attempt) {
      const reusable =
        attempt.verifiedUntil === null &&
        attempt.checkCount < MSW_PHONE_VERIFICATION_MAX_CHECKS &&
        attempt.expiresAt > now &&
        attempt.phoneNumber === number;
      if (reusable) return ok(challenge(attempt));
      if (attempt.createdAt + MSW_PHONE_VERIFICATION_START_COOLDOWN_MS > now) {
        return fail(429, 'PHONE_VERIFICATION_RATE_LIMIT', '잠시 후 휴대폰 번호 인증을 다시 시도해 주세요.');
      }
    }
    attempt = newAttempt(body.phoneNumber, now);
    return ok(challenge(attempt));
  }),

  // 인증 확인. 5초 간격, 최대 5회. 문자가 왔으면 VERIFIED(10분 안에 저장), 아니면 PENDING.
  http.post('*/api/users/phone-verifications/:verificationId/confirm', ({ request, params }) => {
    if (!authorized(request)) return fail(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    const now = Date.now();
    const active = findActive(params.verificationId, now);
    if (!active) return ok({ status: 'EXPIRED' });
    if (active.verifiedUntil !== null) return ok({ status: 'VERIFIED' });
    if (active.checkCount >= MSW_PHONE_VERIFICATION_MAX_CHECKS) return ok({ status: 'EXPIRED' });
    if (active.lastCheckedAt !== null && active.lastCheckedAt + MSW_PHONE_VERIFICATION_CHECK_COOLDOWN_MS > now) {
      return fail(429, 'PHONE_VERIFICATION_RATE_LIMIT', '잠시 후 휴대폰 번호 인증을 다시 시도해 주세요.');
    }
    active.checkCount += 1;
    active.lastCheckedAt = now;
    if (!smsReceived) return ok({ status: 'PENDING' });
    active.verifiedUntil = now + MSW_PHONE_VERIFICATION_SAVE_WINDOW_MS;
    return ok({ status: 'VERIFIED' });
  }),
];
