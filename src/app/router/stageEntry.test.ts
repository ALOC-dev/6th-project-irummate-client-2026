import { describe, expect, it } from 'vitest';

import type { OnboardingStage } from '@features/auth';

import { paths } from './paths';
import { canOpenOnboardingPath, canReturnTo, entryPathFor } from './stageEntry';

const { terms, intro, profile, nickname, certification } = paths.onboarding;

describe('canOpenOnboardingPath', () => {
  it.each<[OnboardingStage, string, boolean]>([
    ['terms', terms, true],
    ['terms', intro, false],
    ['intro', intro, true],
    ['intro', terms, false],
    ['intro', profile, false],
    ['profile', profile, true],
    ['profile', intro, true], // 소개 다시 보기
    ['profile', terms, false],
    ['profile', certification, false],
    ['profile', nickname, false],
    ['certification', nickname, false], // 닉네임은 인증 다음 단계
    ['nickname', nickname, true],
    ['nickname', profile, false], // 마지막 단계라 앞 단계로 돌아가지 않는다
    ['nickname', certification, false], // 인증을 요청했거나 건너뛰었다
    ['nickname', terms, false],
    ['pending', nickname, false],
    ['certification', certification, true],
    ['certification', profile, true], // 기본 정보 고치러 돌아가기(ADR 0011)
    ['certification', intro, false],
    ['certification', terms, false],
    ['pending', certification, false],
    ['pending', profile, false],
    ['uncertified', certification, true], // 매칭에서 인증하러 가기
    ['uncertified', nickname, false],
    ['uncertified', profile, false],
    ['certified', terms, false],
    ['admin', terms, false],
    ['login', terms, false],
  ])('%s 단계에서 %s → %s', (stage, path, expected) => {
    expect(canOpenOnboardingPath(stage, path)).toBe(expected);
  });
});

describe('canReturnTo', () => {
  it.each<[OnboardingStage, string, boolean]>([
    ['certified', paths.match, true],
    ['certified', paths.chatRoom('3'), true],
    ['pending', paths.mate, true],
    ['uncertified', paths.match, true],
    ['uncertified', paths.admin.home, false],
    ['certified', paths.admin.home, false],
    ['admin', paths.admin.home, true],
    ['admin', '/admin/users', true],
    ['admin', '/administrator', false],
    ['admin', paths.home, false],
    ['terms', paths.match, false],
    ['certification', paths.match, false],
  ])('%s 단계는 %s로 돌아감 → %s', (stage, path, expected) => {
    expect(canReturnTo(stage, path)).toBe(expected);
  });
});

describe('entryPathFor', () => {
  it('관리자 웹에서 일반 사용자는 로그인으로', () => {
    expect(entryPathFor('certified', 'admin-web')).toBe(paths.login);
    expect(entryPathFor('admin', 'admin-web')).toBe(paths.admin.home);
  });
});
