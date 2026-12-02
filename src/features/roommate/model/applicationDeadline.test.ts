import { describe, expect, it } from 'vitest';

import { ddayLabel } from './applicationDeadline';
import { daysBetween, kstDateOf, kstToday } from './kstDate';

describe('ddayLabel', () => {
  // 한국 시각 2026-12-02 10:00
  const now = new Date('2026-12-02T01:00:00Z');

  it.each([
    ['2026-12-07', 'D-5'],
    ['2026-12-03', 'D-1'],
    ['2026-12-02', 'D-DAY'],
    ['2026-12-01', null],
    [null, null],
    ['12/07', null],
  ])('마감 %s → %s', (endDate, expected) => {
    expect(ddayLabel(endDate, now)).toBe(expected);
  });

  it('한국 자정 경계: UTC로는 전날이어도 한국 날짜로 센다', () => {
    // 한국 시각 2026-12-07 00:30 (UTC 12-06 15:30) → 마감 당일
    expect(ddayLabel('2026-12-07', new Date('2026-12-06T15:30:00Z'))).toBe('D-DAY');
    // 한국 시각 2026-12-06 23:59 (UTC 12-06 14:59) → 하루 전
    expect(ddayLabel('2026-12-07', new Date('2026-12-06T14:59:00Z'))).toBe('D-1');
  });
});

describe('kstDate', () => {
  it('지금의 한국 날짜', () => {
    expect(kstToday(new Date('2026-12-01T15:00:00Z'))).toBe('2026-12-02');
    expect(kstToday(new Date('2026-12-01T14:59:59Z'))).toBe('2026-12-01');
  });

  it.each([
    ['2026-12-02T23:59:59', '2026-12-02'],
    ['2026-12-02T00:00:00.123', '2026-12-02'],
    ['2026-12-02', '2026-12-02'],
    ['2026-12-01T15:00:00Z', '2026-12-02'],
    ['2026-12-02T08:00:00+09:00', '2026-12-02'],
    ['내일', null],
    [null, null],
  ])('%s → %s', (value, expected) => {
    expect(kstDateOf(value)).toBe(expected);
  });

  it('날 수', () => {
    expect(daysBetween('2026-12-02', '2026-12-07')).toBe(5);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-12-02', '2026-12-01')).toBe(-1);
  });
});
