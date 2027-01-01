import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import { isSignupTokenRejected, readSocialLoginResult } from './socialLogin';

describe('readSocialLoginResult', () => {
  it.each<[string, unknown, ReturnType<typeof readSocialLoginResult>]>([
    ['기존 회원', { status: 'LOGIN_SUCCESS', accessToken: 'a' }, { status: 'loggedIn', accessToken: 'a' }],
    ['status가 없는 이전 응답', { accessToken: 'a' }, { status: 'loggedIn', accessToken: 'a' }],
    ['신규 회원', { status: 'SIGNUP_REQUIRED', signupToken: 's', expiresIn: 300 }, { status: 'signupRequired', signupToken: 's', expiresIn: 300 }],
    ['만료 시간이 없으면 10분', { status: 'SIGNUP_REQUIRED', signupToken: 's' }, { status: 'signupRequired', signupToken: 's', expiresIn: 600 }],
  ])('%s', (_name, raw, expected) => {
    expect(readSocialLoginResult(raw)).toEqual(expected);
  });

  it.each<[string, unknown]>([
    ['빈 응답', null],
    ['가입 토큰 없음', { status: 'SIGNUP_REQUIRED' }],
    ['접근 토큰 없음', { status: 'LOGIN_SUCCESS' }],
    ['모르는 상태', { status: 'SOMETHING', accessToken: 'a' }],
  ])('%s → 서버 오류', (_name, raw) => {
    expect(() => readSocialLoginResult(raw)).toThrow(AppError);
  });
});

describe('isSignupTokenRejected', () => {
  it.each<[string, AppError, boolean]>([
    ['서버의 가입 토큰 거절(400 INVALID_SIGNUP_TOKEN)', new AppError({ kind: 'validation', status: 400, code: 'INVALID_SIGNUP_TOKEN' }), true],
    ['코드 없는 401', new AppError({ kind: 'auth', status: 401 }), false],
    ['입력 오류(400 INVALID_INPUT)', new AppError({ kind: 'validation', status: 400, code: 'INVALID_INPUT' }), false],
    ['버전 충돌', new AppError({ kind: 'server', status: 409, code: 'CONSENT_VERSION_CONFLICT' }), false],
  ])('%s', (_name, error, expected) => {
    expect(isSignupTokenRejected(error)).toBe(expected);
  });
});
