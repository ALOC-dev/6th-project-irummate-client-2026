import { describe, expect, it } from 'vitest';

import { canEditSurvey, canSubmitSurvey, matchingPhase, toMatchingPeriod, type MatchingPhase } from './matchingPhase';

const PERIOD = { surveyStartDate: '2026-12-01', matchStartDate: '2026-12-08', matchEndDate: '2026-12-15' };

// 한국 시각 정오
function kstNoon(date: string): Date {
  return new Date(`${date}T03:00:00Z`);
}

describe('toMatchingPeriod', () => {
  it('날짜 셋이 모두 맞으면 기간', () => {
    expect(toMatchingPeriod({ ...PERIOD, extra: 1 })).toEqual(PERIOD);
  });

  it.each([
    ['null', null],
    ['날짜 빠짐', { surveyStartDate: '2026-12-01', matchStartDate: '2026-12-08' }],
    ['형식 다름', { ...PERIOD, matchEndDate: '12/15' }],
    ['시각 포함', { ...PERIOD, matchStartDate: '2026-12-08T00:00:00' }],
    ['순서 거꾸로', { ...PERIOD, matchStartDate: '2026-12-20' }],
  ])('%s → null', (_, raw) => {
    expect(toMatchingPeriod(raw)).toBeNull();
  });
});

describe('matchingPhase', () => {
  it.each<[string, MatchingPhase]>([
    ['2026-11-30', 'beforeSurvey'],
    ['2026-12-01', 'survey'],
    ['2026-12-07', 'survey'],
    ['2026-12-08', 'matching'],
    ['2026-12-15', 'matching'],
    ['2026-12-16', 'ended'],
  ])('%s → %s', (date, expected) => {
    expect(matchingPhase(PERIOD, kstNoon(date))).toBe(expected);
  });

  it('한국 자정 경계: UTC로는 전날이어도 한국 날짜로 판단한다', () => {
    // 한국 시각 2026-12-08 00:10 (UTC 12-07 15:10) → 매칭 시작일
    expect(matchingPhase(PERIOD, new Date('2026-12-07T15:10:00Z'))).toBe('matching');
    // 한국 시각 2026-12-07 23:59 (UTC 12-07 14:59) → 아직 설문 기간
    expect(matchingPhase(PERIOD, new Date('2026-12-07T14:59:00Z'))).toBe('survey');
  });
});

describe('설문 제출·수정 가능 여부(서버 MatchingPeriod 규칙)', () => {
  it.each<[MatchingPhase, boolean, boolean]>([
    ['beforeSurvey', false, true],
    ['survey', true, true],
    ['matching', true, false],
    ['ended', false, false],
  ])('%s: 제출 %s, 수정 %s', (phase, submit, edit) => {
    expect(canSubmitSurvey(phase)).toBe(submit);
    expect(canEditSurvey(phase)).toBe(edit);
  });
});
