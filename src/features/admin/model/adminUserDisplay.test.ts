import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import {
  banFailureMessage,
  banReasonError,
  certificationStatusLabel,
  formatAdminDate,
  genderLabel,
} from './adminUserDisplay';

describe('표시 문구', () => {
  it.each([
    ['MALE', '남성'],
    ['FEMALE', '여성'],
    ['OTHER', 'OTHER'],
    ['', '-'],
  ])('성별 %s → %s', (value, expected) => {
    expect(genderLabel(value)).toBe(expected);
  });

  it.each([
    ['NONE', '인증 안 함'],
    ['PENDING', '심사 중'],
    ['APPROVED', '인증 완료'],
    ['NEW_STATE', 'NEW_STATE'],
  ])('인증 상태 %s → %s', (value, expected) => {
    expect(certificationStatusLabel(value)).toBe(expected);
  });

  it.each<[string | null, string]>([
    ['2026-11-03T09:05:00', '2026.11.03'],
    ['2026-11-03', '2026.11.03'],
    ['어제', '-'],
    [null, '-'],
  ])('날짜 %s → %s', (value, expected) => {
    expect(formatAdminDate(value)).toBe(expected);
  });
});

describe('banReasonError', () => {
  it.each<[string, string | null]>([
    ['욕설 반복', null],
    ['   ', '정지 사유를 적어 주세요'],
    ['a'.repeat(500), null],
    ['a'.repeat(501), '정지 사유는 500자까지 적을 수 있어요'],
  ])('%#', (reason, expected) => {
    expect(banReasonError(reason)).toBe(expected);
  });
});

describe('banFailureMessage', () => {
  const error = (status: number) => new AppError({ kind: 'server', status });
  it.each<[unknown, 'ban' | 'unban', string]>([
    [error(403), 'ban', '탈퇴한 계정은 정지할 수 없어요'],
    [error(400), 'ban', '정지할 수 없는 계정이에요'],
    [error(400), 'unban', '이미 정지가 풀린 계정이에요'],
    [error(404), 'unban', '사용자를 찾을 수 없어요'],
    [new Error('network'), 'ban', '정지하지 못했어요. 잠시 후 다시 시도해 주세요'],
    [error(500), 'unban', '해제하지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('%#', (value, action, expected) => {
    expect(banFailureMessage(value, action)).toBe(expected);
  });
});
