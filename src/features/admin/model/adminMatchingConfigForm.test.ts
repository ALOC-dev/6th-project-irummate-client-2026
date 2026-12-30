import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import {
  formatMatchDate,
  isSameMatchingConfig,
  matchingConfigErrors,
  matchingConfigFailureMessage,
} from './adminMatchingConfigForm';

const config = (surveyStartDate: string, matchStartDate: string, matchEndDate: string) => ({
  surveyStartDate,
  matchStartDate,
  matchEndDate,
});

describe('일정 입력 검사', () => {
  it.each([
    ['순서가 맞음', config('2027-02-01T09:00', '2027-02-10T09:00', '2027-02-20T18:00'), {}],
    ['설문 시작 = 매칭 시작은 허용', config('2027-02-10T09:00', '2027-02-10T09:00', '2027-02-20T18:00'), {}],
    [
      '설문 시작이 매칭 시작보다 뒤',
      config('2027-02-11T09:00', '2027-02-10T09:00', '2027-02-20T18:00'),
      { matchStartDate: '매칭 시작은 설문 시작과 같거나 뒤여야 해요' },
    ],
    [
      '매칭 시작 = 매칭 종료는 안 됨',
      config('2027-02-01T09:00', '2027-02-10T09:00', '2027-02-10T09:00'),
      { matchEndDate: '매칭 종료는 매칭 시작보다 뒤여야 해요' },
    ],
    [
      '두 규칙을 모두 어김',
      config('2027-02-11T09:00', '2027-02-10T09:00', '2027-02-09T09:00'),
      { matchStartDate: '매칭 시작은 설문 시작과 같거나 뒤여야 해요', matchEndDate: '매칭 종료는 매칭 시작보다 뒤여야 해요' },
    ],
    [
      '빈 칸은 빈 칸 오류만',
      config('', '2027-02-10T09:00', ''),
      { surveyStartDate: '설문 시작 시각을 정해 주세요', matchEndDate: '매칭 종료 시각을 정해 주세요' },
    ],
    [
      '초가 붙은 값',
      config('2027-02-01T09:00:30', '2027-02-10T09:00', '2027-02-20T18:00'),
      { surveyStartDate: '설문 시작 시각을 분 단위로 정해 주세요' },
    ],
  ])('%s', (_, value, expected) => {
    expect(matchingConfigErrors(value)).toEqual(expected);
  });
});

describe('표시', () => {
  it.each([
    ['2027-02-01T09:05', '2027.02.01 09:05'],
    ['2027-02-01', '-'],
    ['', '-'],
  ])('%s → %s', (value, expected) => {
    expect(formatMatchDate(value)).toBe(expected);
  });

  it('세 값이 모두 같아야 같은 일정이다', () => {
    const base = config('2027-02-01T09:00', '2027-02-10T09:00', '2027-02-20T18:00');
    expect(isSameMatchingConfig(base, { ...base })).toBe(true);
    expect(isSameMatchingConfig(base, { ...base, matchEndDate: '2027-02-20T18:01' })).toBe(false);
  });

  it.each<[unknown, string]>([
    [new AppError({ kind: 'validation', status: 400, code: 'INVALID_INPUT' }), '일정 순서와 형식을 다시 확인해 주세요'],
    [new AppError({ kind: 'server', status: 500 }), '저장하지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('실패 %#', (error, expected) => {
    expect(matchingConfigFailureMessage(error)).toBe(expected);
  });
});
