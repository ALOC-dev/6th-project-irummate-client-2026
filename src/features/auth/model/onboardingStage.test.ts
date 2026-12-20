import { describe, expect, it } from 'vitest';

import type { AuthStatusUser } from './authStatus';
import { getOnboardingStage, type OnboardingProgress } from './onboardingStage';
import type { OnboardingStage } from './types';

const base: AuthStatusUser = {
  id: 'hash-1',
  nickname: '테스트',
  role: 'USER',
  status: 'ACTIVE',
  certificationStatus: 'NONE',
  detailsCompleted: false,
  surveyCompleted: false,
  termsAgreed: null,
};

const fresh: OnboardingProgress = { introCompleted: false, nicknameCompleted: false, certificationSkipped: false };
// 이 기기에서 소개·닉네임 화면을 모두 끝냄
const introDone: OnboardingProgress = { introCompleted: true, nicknameCompleted: true, certificationSkipped: false };
// 소개는 끝냈고 닉네임은 아직(또는 다른 기기에서 이어 함)
const nicknameLeft: OnboardingProgress = { introCompleted: true, nicknameCompleted: false, certificationSkipped: false };
// 인증까지 건너뜀
const skipped: OnboardingProgress = { ...introDone, certificationSkipped: true };

describe('getOnboardingStage', () => {
  it.each<[string, Partial<AuthStatusUser> | null, OnboardingProgress, OnboardingStage]>([
    // 1. 로그인
    ['사용자 없음 → login', null, fresh, 'login'],
    ['역할을 알 수 없음 → login', { role: null }, introDone, 'login'],
    ['정지 계정 → login', { status: 'BANNED', certificationStatus: 'APPROVED' }, introDone, 'login'],
    ['탈퇴 계정 → login', { status: 'WITHDRAWN' }, introDone, 'login'],
    ['계정 상태를 알 수 없음 → login', { status: null }, introDone, 'login'],
    // 2. 관리자
    ['관리자 → admin', { role: 'ADMIN' }, fresh, 'admin'],
    ['관리자는 인증 승인이어도 admin', { role: 'ADMIN', certificationStatus: 'APPROVED' }, fresh, 'admin'],
    ['정지된 관리자 → login', { role: 'ADMIN', status: 'BANNED' }, fresh, 'login'],
    // 3. 인증 승인
    ['인증 승인 → certified', { detailsCompleted: true, certificationStatus: 'APPROVED' }, introDone, 'certified'],
    ['인증 승인은 다른 기기(소개 표시 없음)여도 certified', { detailsCompleted: true, certificationStatus: 'APPROVED' }, fresh, 'certified'],
    ['인증 승인은 설문 미완료여도 certified', { detailsCompleted: true, certificationStatus: 'APPROVED', surveyCompleted: false }, fresh, 'certified'],
    // 4. 약관 (termsAgreed: 서버 동의 기록. null이면 묻지 않음)
    ['서버 동의 기록이 미동의 → terms', { termsAgreed: false }, fresh, 'terms'],
    ['소개 표시가 있어도 서버 동의 기록이 미동의 → terms', { termsAgreed: false }, introDone, 'terms'],
    ['동의 기록을 묻지 않았고 기본 정보도 없음 → terms', { termsAgreed: null }, fresh, 'terms'],
    // 5. 소개
    ['서버 동의 기록이 동의 → intro', { termsAgreed: true }, fresh, 'intro'],
    ['기본 정보를 냈으면(서버가 동의 확인) 이 기기에 소개 표시 없음 → intro', { detailsCompleted: true }, fresh, 'intro'],
    // 6. 기본 정보
    ['동의·소개 후 → profile', { termsAgreed: true }, introDone, 'profile'],
    // 7. 심사 중
    ['인증 심사 중 → pending', { detailsCompleted: true, certificationStatus: 'PENDING' }, introDone, 'pending'],
    ['심사 중이면 이 기기에 닉네임 표시가 없어도 pending(가입을 마침)', { detailsCompleted: true, certificationStatus: 'PENDING' }, nicknameLeft, 'pending'],
    // 8. 인증 반려·만료
    ['인증 반려 → uncertified', { detailsCompleted: true, certificationStatus: 'REJECTED' }, introDone, 'uncertified'],
    ['인증 만료 → uncertified', { detailsCompleted: true, certificationStatus: 'EXPIRED' }, introDone, 'uncertified'],
    ['인증 반려면 닉네임 표시가 없어도 uncertified(가입을 마침)', { detailsCompleted: true, certificationStatus: 'REJECTED' }, nicknameLeft, 'uncertified'],
    // 9. 닉네임
    ['기본 정보 완료, 이 기기에서 닉네임 미완료 → nickname', { detailsCompleted: true }, nicknameLeft, 'nickname'],
    ['건너뜀 표시가 있어도 닉네임 미완료면 nickname', { detailsCompleted: true }, { ...nicknameLeft, certificationSkipped: true }, 'nickname'],
    ['닉네임 표시가 있어도 기본 정보가 먼저 → profile', { termsAgreed: true }, introDone, 'profile'],
    ['인증 승인이면 닉네임 표시가 없어도 certified', { detailsCompleted: true, certificationStatus: 'APPROVED' }, nicknameLeft, 'certified'],
    // 10. 기숙사 인증
    ['기본 정보 완료, 인증 요청 없음 → certification', { detailsCompleted: true }, introDone, 'certification'],
    ['인증을 건너뜀 → uncertified', { detailsCompleted: true }, skipped, 'uncertified'],
    ['건너뛴 뒤 인증을 요청하면 → pending', { detailsCompleted: true, certificationStatus: 'PENDING' }, skipped, 'pending'],
    ['건너뛴 뒤 승인되면 → certified', { detailsCompleted: true, certificationStatus: 'APPROVED' }, skipped, 'certified'],
  ])('%s', (_name, override, progress, expected) => {
    const user = override === null ? null : { ...base, ...override };
    expect(getOnboardingStage(user, progress)).toBe(expected);
  });
});
