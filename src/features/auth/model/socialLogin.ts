import { AppError, isAppError } from '@shared/api';

import type { AgeConfirmation } from './ageConfirmation';

// 소셜 로그인 응답(카카오 콜백·Apple 로그인의 data) → 기존 회원 로그인 / 신규 회원 가입 필요.
// 서버: LOGIN_SUCCESS면 accessToken, SIGNUP_REQUIRED면 signupToken과 expiresIn(초)을 준다(이슈 #160).
// status가 없고 accessToken만 있으면 기존 회원으로 본다(가입 분리 전 서버 응답).
export type SocialLoginResult =
  | { status: 'loggedIn'; accessToken: string }
  | { status: 'signupRequired'; signupToken: string; expiresIn: number };

// 서버가 만료 시간을 주지 않았을 때 쓰는 값(서버 기본 10분).
const DEFAULT_SIGNUP_EXPIRES_IN = 600;

export function readSocialLoginResult(raw: unknown): SocialLoginResult {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (data.status === 'SIGNUP_REQUIRED') {
    if (typeof data.signupToken !== 'string' || !data.signupToken) throw new AppError({ kind: 'server' });
    const expiresIn = typeof data.expiresIn === 'number' && data.expiresIn > 0 ? data.expiresIn : DEFAULT_SIGNUP_EXPIRES_IN;
    return { status: 'signupRequired', signupToken: data.signupToken, expiresIn };
  }
  if (data.status !== undefined && data.status !== 'LOGIN_SUCCESS') throw new AppError({ kind: 'server' });
  return { status: 'loggedIn', accessToken: readAccessToken(data) };
}

// 서버가 응답 형식을 어긴 경우. 서버 오류 기본 문구를 보인다.
export function readAccessToken(raw: unknown): string {
  const accessToken = raw && typeof raw === 'object' ? (raw as { accessToken?: unknown }).accessToken : undefined;
  if (typeof accessToken !== 'string' || !accessToken) throw new AppError({ kind: 'server' });
  return accessToken;
}

interface Agreement {
  agreed: boolean;
  documentVersion: string;
}

// 가입 화면에서 받은 동의(만 14세 확인 + 필수 약관 2개). terms feature의 가입 동의와 모양이 같다.
export interface SignupConsents extends AgeConfirmation {
  termsOfService: Agreement;
  profileCollection: Agreement;
}

export interface SignupRequest extends SignupConsents {
  signupToken: string;
}

// 임시 가입 토큰이 만료됐거나, 다른 곳에서 다시 로그인해 새 토큰이 나와 무효가 됨. 서버는 둘 다 400 INVALID_SIGNUP_TOKEN으로 답한다.
// 다시 로그인해 새 토큰을 받아야 한다.
export const SIGNUP_TOKEN_ERROR_CODES = ['INVALID_SIGNUP_TOKEN'] as const;

export function isSignupTokenRejected(error: unknown): boolean {
  if (!isAppError(error)) return false;
  return SIGNUP_TOKEN_ERROR_CODES.some((code) => code === error.code);
}
