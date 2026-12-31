import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import { certificationReviewFailure, certificationTabFrom, rejectCommentError } from './adminCertificationDisplay';

describe('상태 탭', () => {
  it.each<[string | null, string]>([
    [null, 'PENDING'],
    ['PENDING', 'PENDING'],
    ['APPROVED', 'APPROVED'],
    ['REJECTED', 'REJECTED'],
    ['EXPIRED', 'EXPIRED'],
    // 모르는 값은 기본 탭
    ['approved', 'PENDING'],
    ['', 'PENDING'],
  ])('?status=%s → %s', (value, expected) => {
    expect(certificationTabFrom(value)).toBe(expected);
  });
});

describe('반려 사유 검사', () => {
  it.each<[string, string | null]>([
    ['', '반려 사유를 적어 주세요'],
    ['   ', '반려 사유를 적어 주세요'],
    ['호실 번호가 안 보여요', null],
    ['가'.repeat(500), null],
    ['가'.repeat(501), '반려 사유는 500자까지 적을 수 있어요'],
  ])('%j → %s', (value, expected) => {
    expect(rejectCommentError(value)).toBe(expected);
  });
});

describe('승인·반려 실패 안내', () => {
  const error = (status: number, code?: string) => new AppError({ kind: 'server', status, code });

  it.each<[AppError | Error, 'approve' | 'reject', string, boolean]>([
    [error(409, 'UPDATE_CONFLICT'), 'approve', '다른 관리자가 먼저 처리한 요청이에요. 최신 상태를 불러왔어요', true],
    [error(409, 'CERTIFICATION_ALREADY_PROCESSED'), 'reject', '다른 관리자가 먼저 처리한 요청이에요. 최신 상태를 불러왔어요', true],
    [error(409, 'CERTIFICATION_SEMESTER_MISMATCH'), 'approve', '지난 학기 요청은 승인할 수 없어요. 반려해 주세요', false],
    [error(404, 'CERTIFICATION_NOT_FOUND'), 'reject', '인증 요청을 찾을 수 없어요', true],
    // 코드 없는 409는 낡은 화면으로 보지 않는다.
    [error(409), 'approve', '승인하지 못했어요. 잠시 후 다시 시도해 주세요', false],
    [error(500), 'reject', '반려하지 못했어요. 잠시 후 다시 시도해 주세요', false],
    [new Error('network'), 'approve', '승인하지 못했어요. 잠시 후 다시 시도해 주세요', false],
  ])('%s (%s) → %s', (value, action, message, stale) => {
    expect(certificationReviewFailure(value, action)).toEqual({ message, stale });
  });
});
