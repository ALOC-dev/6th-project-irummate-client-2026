import { describe, expect, it } from 'vitest';

import { canEditSurvey, canSubmitSurvey, matchingPhase, toMatchingPeriod, type MatchingPhase } from './matchingPhase';

const PERIOD = { surveyStartDate: '2026-12-01T09:00', matchStartDate: '2026-12-08T14:30', matchEndDate: '2026-12-15T18:00' };

// 한국 시각 'YYYY-MM-DDTHH:mm:ss' → Date
function kst(dateTime: string): Date {
  return new Date(`${dateTime}+09:00`);
}

describe('toMatchingPeriod', () => {
  it('시각 셋이 모두 맞으면 기간', () => {
    expect(toMatchingPeriod({ ...PERIOD, extra: 1 })).toEqual(PERIOD);
  });

  it('초가 붙어 와도 분까지만 쓴다', () => {
    expect(toMatchingPeriod({ ...PERIOD, matchEndDate: '2026-12-15T18:00:00' })).toEqual(PERIOD);
  });

  it('날짜만 오면(시각 지원 전 서버) 시작은 00:00, 종료는 그날까지 포함(다음 날 00:00)', () => {
    expect(toMatchingPeriod({ surveyStartDate: '2026-12-01', matchStartDate: '2026-12-08', matchEndDate: '2026-12-15' })).toEqual({
      surveyStartDate: '2026-12-01T00:00',
      matchStartDate: '2026-12-08T00:00',
      matchEndDate: '2026-12-16T00:00',
    });
  });

  it('설문 시작과 매칭 시작은 같아도 된다', () => {
    const same = { ...PERIOD, surveyStartDate: PERIOD.matchStartDate };
    expect(toMatchingPeriod(same)).toEqual(same);
  });

  it.each([
    ['null', null],
    ['시각 빠짐', { surveyStartDate: '2026-12-01T09:00', matchStartDate: '2026-12-08T14:30' }],
    ['형식 다름', { ...PERIOD, matchEndDate: '12/15 18:00' }],
    ['시간대 포함', { ...PERIOD, matchStartDate: '2026-12-08T14:30:00+09:00' }],
    ['순서 거꾸로', { ...PERIOD, matchStartDate: '2026-12-20T00:00' }],
    ['매칭 시작 = 종료', { ...PERIOD, matchStartDate: PERIOD.matchEndDate }],
  ])('%s → null', (_, raw) => {
    expect(toMatchingPeriod(raw)).toBeNull();
  });
});

describe('matchingPhase', () => {
  it.each<[string, MatchingPhase]>([
    ['2026-12-01T08:59:59', 'beforeSurvey'],
    ['2026-12-01T09:00:00', 'survey'],
    ['2026-12-08T14:29:59', 'survey'],
    ['2026-12-08T14:30:00', 'matching'],
    ['2026-12-15T17:59:59', 'matching'],
    ['2026-12-15T18:00:00', 'ended'],
  ])('한국 시각 %s → %s (시작 포함, 종료 제외)', (dateTime, expected) => {
    expect(matchingPhase(PERIOD, kst(dateTime))).toBe(expected);
  });

  it('한국 자정 경계: UTC로는 전날이어도 한국 시각으로 판단한다', () => {
    const midnight = { ...PERIOD, matchStartDate: '2026-12-08T00:00' };
    // 한국 시각 2026-12-08 00:10 (UTC 12-07 15:10) → 매칭 시작
    expect(matchingPhase(midnight, new Date('2026-12-07T15:10:00Z'))).toBe('matching');
    // 한국 시각 2026-12-07 23:59 (UTC 12-07 14:59) → 아직 설문 기간
    expect(matchingPhase(midnight, new Date('2026-12-07T14:59:00Z'))).toBe('survey');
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
