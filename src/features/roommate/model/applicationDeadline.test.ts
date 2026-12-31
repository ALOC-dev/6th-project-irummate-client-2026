import { describe, expect, it } from 'vitest';

import { ddayLabel } from './applicationDeadline';
import { daysBetween, kstDateOf, kstNowMinute, kstToday, monthDayLabel } from './kstDate';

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

  it.each([
    ['2026-12-07T18:00', 'D-5'],
    ['2026-12-02T18:00', 'D-DAY'],
    // 종료 시각은 제외: 00:00에 끝나면 전날이 마지막 날
    ['2026-12-03T00:00', 'D-DAY'],
    ['2026-12-04T00:00', 'D-1'],
    // 오늘 마감 시각이 지났으면 숨김
    ['2026-12-02T10:00', null],
    ['2026-12-02T09:59', null],
    ['2026-12-02T10:01', 'D-DAY'],
    // 'YYYY-MM-DDTHH:mm' 말고는 읽지 않음
    ['2026-12-07T18:00Z', null],
    ['2026-12-07T18:00:00', null],
  ])('마감 시각 %s → %s', (endDate, expected) => {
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

  it('지금의 한국 시각(분까지)', () => {
    expect(kstNowMinute(new Date('2026-12-01T15:04:59Z'))).toBe('2026-12-02T00:04');
  });

  it.each([
    ['2026-12-08', '12월 8일'],
    ['2026-12-08T14:30', '12월 8일'],
    ['12/08', null],
    [null, null],
  ])('월·일 %s → %s', (value, expected) => {
    expect(monthDayLabel(value)).toBe(expected);
  });

  it('날 수', () => {
    expect(daysBetween('2026-12-02', '2026-12-07')).toBe(5);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-12-02', '2026-12-01')).toBe(-1);
  });
});
