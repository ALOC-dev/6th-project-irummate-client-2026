import { describe, expect, it } from 'vitest';

import type { AuthStatusUser } from './authStatus';
import { getOnboardingStage, type OnboardingProgress } from './onboardingStage';
import type { OnboardingStage } from './types';

// 가입 중인 사용자(닉네임을 아직 정하지 않음)
const base: AuthStatusUser = {
  id: 'hash-1',
  nickname: null,
  role: 'USER',
  status: 'ACTIVE',
  certificationStatus: 'NONE',
  detailsCompleted: false,
  surveyCompleted: false,
  termsAgreed: null,
};

// 기본 정보를 냈음
const details: Partial<AuthStatusUser> = { detailsCompleted: true };
// 기본 정보와 닉네임까지 정함(가입을 마침)
const signedUp: Partial<AuthStatusUser> = { detailsCompleted: true, nickname: '이룸' };

const fresh: OnboardingProgress = { introCompleted: false, certificationSkipped: false };
// 이 기기에서 소개를 끝냄
const introDone: OnboardingProgress = { introCompleted: true, certificationSkipped: false };
// 인증까지 건너뜀
const skipped: OnboardingProgress = { introCompleted: true, certificationSkipped: true };

describe('getOnboardingStage', () => {
  it.each<[string, Partial<AuthStatusUser> | null, OnboardingProgress, OnboardingStage]>([
    // 1. 로그인
    ['사용자 없음 → login', null, fresh, 'login'],
    ['역할을 알 수 없음 → login', { role: null }, introDone, 'login'],
    ['정지 계정 → login', { ...signedUp, status: 'BANNED', certificationStatus: 'APPROVED' }, introDone, 'login'],
    ['탈퇴 계정 → login', { status: 'WITHDRAWN' }, introDone, 'login'],
    ['계정 상태를 알 수 없음 → login', { status: null }, introDone, 'login'],
    // 2. 관리자(만 14세 확인보다 먼저)
    ['관리자 → admin', { role: 'ADMIN' }, fresh, 'admin'],
    ['만 14세 확인 기록이 없는 관리자도 admin', { role: 'ADMIN', serverStage: 'AGE_CONFIRMATION' }, fresh, 'admin'],
    ['관리자는 인증 승인이어도 admin', { role: 'ADMIN', certificationStatus: 'APPROVED' }, fresh, 'admin'],
    ['정지된 관리자 → login', { role: 'ADMIN', status: 'BANNED' }, fresh, 'login'],
    // 2-1. 만 14세 확인 전(서버 가입 단계) → 확인 화면
    ['서버 단계가 만 14세 확인 → age', { serverStage: 'AGE_CONFIRMATION' }, introDone, 'age'],
    ['가입을 마쳤어도 만 14세 확인 전이면 age', { ...signedUp, certificationStatus: 'APPROVED', serverStage: 'AGE_CONFIRMATION' }, introDone, 'age'],
    // 3. 인증 승인 + 닉네임 있음
    ['인증 승인 → certified', { ...signedUp, certificationStatus: 'APPROVED' }, introDone, 'certified'],
    ['인증 승인은 다른 기기(소개 표시 없음)여도 certified', { ...signedUp, certificationStatus: 'APPROVED' }, fresh, 'certified'],
    ['인증 승인은 설문 미완료여도 certified', { ...signedUp, certificationStatus: 'APPROVED', surveyCompleted: false }, fresh, 'certified'],
    ['닉네임을 정하기 전에 승인됨 → nickname', { ...details, certificationStatus: 'APPROVED' }, introDone, 'nickname'],
    // 서버 가입 단계가 동의 단계면 기본 정보·인증 승인과 상관없이 약관 재동의
    ['인증 승인 + 닉네임이어도 서버 단계가 약관 동의 → terms', { ...signedUp, certificationStatus: 'APPROVED', serverStage: 'TERMS_CONSENT' }, introDone, 'terms'],
    ['기본 정보를 냈어도 서버 단계가 수집 동의 → terms', { ...details, serverStage: 'PROFILE_CONSENT' }, introDone, 'terms'],
    ['서버 단계가 기본 정보면 동의를 마친 것 → intro', { termsAgreed: false, serverStage: 'DETAILS' }, fresh, 'intro'],
    ['서버 단계가 가입 완료 + 인증 승인 → certified', { ...signedUp, certificationStatus: 'APPROVED', serverStage: 'COMPLETE' }, introDone, 'certified'],
    // 4. 약관 (termsAgreed: 서버 동의 기록. null이면 묻지 않음)
    ['서버 동의 기록이 미동의 → terms', { termsAgreed: false }, fresh, 'terms'],
    ['소개 표시가 있어도 서버 동의 기록이 미동의 → terms', { termsAgreed: false }, introDone, 'terms'],
    ['동의 기록을 묻지 않았고 기본 정보도 없음 → terms', { termsAgreed: null }, fresh, 'terms'],
    // 5. 소개
    ['서버 동의 기록이 동의 → intro', { termsAgreed: true }, fresh, 'intro'],
    ['기본 정보를 냈으면(서버가 동의 확인) 이 기기에 소개 표시 없음 → intro', details, fresh, 'intro'],
    // 6. 기본 정보
    ['동의·소개 후 → profile', { termsAgreed: true }, introDone, 'profile'],
    // 7. 기숙사 인증
    ['기본 정보 완료, 인증 요청 없음 → certification', details, introDone, 'certification'],
    ['인증 반려된 채 닉네임 전이면 인증 화면을 다시 띄우지 않음 → nickname', { ...details, certificationStatus: 'REJECTED' }, introDone, 'nickname'],
    // 8. 닉네임
    ['인증을 요청함 → nickname', { ...details, certificationStatus: 'PENDING' }, introDone, 'nickname'],
    ['인증을 건너뜀 → nickname', details, skipped, 'nickname'],
    ['닉네임 전에 인증 만료 → nickname', { ...details, certificationStatus: 'EXPIRED' }, introDone, 'nickname'],
    // 9. 심사 중
    ['닉네임까지 정하고 심사 중 → pending', { ...signedUp, certificationStatus: 'PENDING' }, introDone, 'pending'],
    // 10. 반려·만료·건너뜀
    ['인증 반려 → uncertified', { ...signedUp, certificationStatus: 'REJECTED' }, introDone, 'uncertified'],
    ['인증 만료 → uncertified', { ...signedUp, certificationStatus: 'EXPIRED' }, introDone, 'uncertified'],
    ['인증을 건너뛰고 닉네임을 정함 → uncertified', signedUp, skipped, 'uncertified'],
    ['건너뜀 표시가 없는 기기여도 닉네임이 있으면 인증 화면을 다시 띄우지 않음 → uncertified', signedUp, introDone, 'uncertified'],
    ['건너뛴 뒤 인증을 요청하면 → pending', { ...signedUp, certificationStatus: 'PENDING' }, skipped, 'pending'],
    ['건너뛴 뒤 승인되면 → certified', { ...signedUp, certificationStatus: 'APPROVED' }, skipped, 'certified'],
  ])('%s', (_name, override, progress, expected) => {
    const user = override === null ? null : { ...base, ...override };
    expect(getOnboardingStage(user, progress)).toBe(expected);
  });
});
