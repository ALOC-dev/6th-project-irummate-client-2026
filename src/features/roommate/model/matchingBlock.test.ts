import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import { isStaleReaction, toMatchingBlock, type MatchingBlock } from './matchingBlock';
import { statusAfterConfirm, statusAfterReaction } from './reactionTransition';

describe('toMatchingBlock', () => {
  it.each<[string, unknown, MatchingBlock]>([
    ['설문 필요', new AppError({ kind: 'forbidden', code: 'SURVEY_REQUIRED' }), 'surveyRequired'],
    ['매칭 기간 아님', new AppError({ kind: 'forbidden', code: 'MATCH_NOT_OPEN' }), 'notOpen'],
    ['매칭 날짜 미설정', new AppError({ kind: 'validation', code: 'MATCH_DATE_NOT_FOUND' }), 'notOpen'],
    ['인증 필요', new AppError({ kind: 'forbidden', code: 'CERTIFICATION_REQUIRED' }), 'certificationRequired'],
    ['동의 필요', new AppError({ kind: 'forbidden', code: 'CONSENT_REQUIRED' }), 'consentRequired'],
    ['연결 끊김', new AppError({ kind: 'network' }), 'network'],
    ['모르는 403', new AppError({ kind: 'forbidden', code: 'FORBIDDEN' }), 'unknown'],
    ['서버 오류', new AppError({ kind: 'server' }), 'unknown'],
    ['AppError 아님', new Error('x'), 'unknown'],
  ])('%s → %s', (_, error, expected) => {
    expect(toMatchingBlock(error)).toBe(expected);
  });
});

describe('isStaleReaction', () => {
  it.each([
    ['HEART_ALREADY_SENT', true],
    ['NOT_HEARTABLE_STATUS', true],
    ['NOT_REJECTABLE_STATUS', true],
    ['NOT_CONFIRMABLE_STATUS', true],
    ['ALREADY_CONFIRMED', true],
    ['CONSENT_REQUIRED', true],
    ['MATCH_NOT_OPEN', false],
  ])('%s → %s', (code, expected) => {
    expect(isStaleReaction(new AppError({ kind: 'conflict', code }))).toBe(expected);
  });

  it('코드 없는 오류는 아님', () => {
    expect(isStaleReaction(new AppError({ kind: 'network' }))).toBe(false);
  });
});

describe('statusAfterReaction', () => {
  it.each([
    ['RECOMMENDED', 'HEART', 'HEART_SENT'],
    ['HEART_RECEIVED', 'HEART', 'HEART_MATCHED'],
    ['HEART_SENT', 'HEART', null],
    ['HEART_MATCHED', 'HEART', null],
    ['RECOMMENDED', 'REJECT', 'REJECTED_BY_ME'],
    ['HEART_SENT', 'REJECT', 'REJECTED_BY_ME'],
    ['HEART_RECEIVED', 'REJECT', 'REJECTED_BY_ME'],
    ['HEART_MATCHED', 'REJECT', 'REJECTED_BY_ME'],
    ['CONFIRM_PENDING', 'REJECT', 'REJECTED_BY_ME'],
    ['FINAL_CONFIRMED', 'REJECT', null],
    ['CLOSED', 'REJECT', null],
    ['SOMETHING_NEW', 'HEART', null],
  ] as const)('%s + %s → %s', (status, reaction, expected) => {
    expect(statusAfterReaction(status, reaction)).toBe(expected);
  });
});

describe('statusAfterConfirm', () => {
  it.each([
    ['HEART_MATCHED', 'CONFIRM_PENDING'],
    ['CONFIRM_PENDING', null],
    ['RECOMMENDED', null],
  ])('%s → %s', (status, expected) => {
    expect(statusAfterConfirm(status)).toBe(expected);
  });
});
