import { describe, expect, it } from 'vitest';

import { cardTags } from './cardTags';
import { monthDayLabel } from './kstDate';

describe('cardTags', () => {
  it('흡연 여부와 상대가 고른 중요 항목 값을 태그로 만든다', () => {
    expect(
      cardTags({
        smokingStatus: 0,
        preferredAnswers: [
          { field: 'BEDTIME', value: 3 },
          { field: 'SNORING', value: 1 },
        ],
      }),
    ).toEqual([
      { kind: 'NON_SMOKING', label: '비흡연' },
      { kind: 'BEDTIME', label: '취침 11시~12시' },
      { kind: 'SNORING', label: '코골이 없음' },
    ]);
  });

  it('흡연 여부가 없거나 모르는 값이면 그 태그를 뺀다', () => {
    expect(cardTags({ smokingStatus: null, preferredAnswers: [{ field: 'CALL_IN_ROOM', value: 9 }] })).toEqual([]);
    expect(cardTags({ smokingStatus: 1, preferredAnswers: [] })).toEqual([{ kind: 'SMOKING', label: '흡연' }]);
  });
});

describe('monthDayLabel', () => {
  it.each([
    ['2026-12-08', '12월 8일'],
    ['2027-01-01', '1월 1일'],
    ['12/08', null],
    [null, null],
  ])('%s → %s', (date, expected) => {
    expect(monthDayLabel(date)).toBe(expected);
  });
});
