import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import type { AdminReport } from '../api/adminReportApi';
import {
  hideableRecruitmentId,
  hideFailureMessage,
  reportNoteError,
  reportPersonLabel,
  reportSourceLabel,
  reportTabFrom,
  reviewFailureMessage,
} from './adminReportDisplay';

describe('상태 탭', () => {
  it.each<[string | null, string]>([
    [null, 'PENDING'],
    ['PENDING', 'PENDING'],
    ['REVIEWED', 'REVIEWED'],
    ['ACTION_TAKEN', 'ACTION_TAKEN'],
    ['DISMISSED', 'DISMISSED'],
    ['reviewed', 'PENDING'],
    ['', 'PENDING'],
  ])('?status=%s → %s', (value, expected) => {
    expect(reportTabFrom(value)).toBe(expected);
  });
});

describe('표시 문구', () => {
  it.each([
    ['RECRUITMENT', '매이트 모집글'],
    ['MATCHING_PROFILE', '매칭 프로필'],
    ['CHAT_MESSAGE', '채팅 메시지'],
    ['NEW_SOURCE', 'NEW_SOURCE'],
    ['', '-'],
  ])('신고한 곳 %s → %s', (value, expected) => {
    expect(reportSourceLabel(value)).toBe(expected);
  });

  it.each<[string | null, boolean, string]>([
    ['닉네임1', false, '닉네임1'],
    ['닉네임1', true, '닉네임1 (탈퇴)'],
    [null, false, '닉네임 없음'],
    [null, true, '닉네임 없음 (탈퇴)'],
  ])('이름 %s, 탈퇴 %s → %s', (nickname, withdrawn, expected) => {
    expect(reportPersonLabel(nickname, withdrawn)).toBe(expected);
  });
});

describe('모집글 숨김 대상', () => {
  const report = (sourceType: string, sourceId: string | null) => ({ sourceType, sourceId }) as AdminReport;

  it.each<[string, string | null, string | null]>([
    ['RECRUITMENT', 'r-1', 'r-1'],
    ['RECRUITMENT', null, null],
    ['CHAT_MESSAGE', 'm-1', null],
    ['MATCHING_PROFILE', 'p-1', null],
  ])('%s %s → %s', (sourceType, sourceId, expected) => {
    expect(hideableRecruitmentId(report(sourceType, sourceId))).toBe(expected);
  });
});

describe('메모 검사', () => {
  it.each<[string, string | null]>([
    ['', null],
    ['가'.repeat(500), null],
    ['가'.repeat(501), '메모는 500자까지 적을 수 있어요'],
  ])('%#', (value, expected) => {
    expect(reportNoteError(value)).toBe(expected);
  });
});

describe('실패 안내', () => {
  const error = (status: number, code?: string) => new AppError({ kind: 'server', status, code });

  it.each<[unknown, string]>([
    [error(404, 'REPORT_NOT_FOUND'), '신고를 찾을 수 없어요'],
    [error(400, 'INVALID_INPUT_VALUE'), '처리 결과나 메모를 다시 확인해 주세요'],
    [error(500), '저장하지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('처리 %s → %s', (value, expected) => {
    expect(reviewFailureMessage(value)).toBe(expected);
  });

  it.each<[unknown, string]>([
    [error(404, 'RECRUITMENT_NOT_FOUND'), '모집글을 찾을 수 없어요. 이미 지워진 글일 수 있어요'],
    [error(404), '모집글을 숨기지 못했어요. 잠시 후 다시 시도해 주세요'],
    [new Error('network'), '모집글을 숨기지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('숨김 %s → %s', (value, expected) => {
    expect(hideFailureMessage(value)).toBe(expected);
  });
});
