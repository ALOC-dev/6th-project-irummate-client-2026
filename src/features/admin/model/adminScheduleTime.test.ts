import { describe, expect, it } from 'vitest';

import {
  addDays,
  currentKstMonth,
  dayLabel,
  groupSchedulesByDate,
  monthFrom,
  monthLabel,
  monthRange,
  sameInstant,
  scheduleTimeText,
  shiftMonth,
  toKstDateTime,
} from './adminScheduleTime';

describe('toKstDateTime', () => {
  it.each([
    ['2026-10-01T10:00:00+09:00', '2026-10-01T10:00'],
    ['2026-09-30T15:00:00Z', '2026-10-01T00:00'],
    ['2026-10-01T01:30:00.000+09:00', '2026-10-01T01:30'],
    ['읽을 수 없음', ''],
  ])('%s → %s', (iso, expected) => {
    expect(toKstDateTime(iso)).toBe(expected);
  });
});

describe('날짜·달 계산', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-03-01', -1, '2027-02-28'],
    ['2028-02-28', 1, '2028-02-29'],
  ])('addDays(%s, %i) → %s', (date, amount, expected) => {
    expect(addDays(date, amount)).toBe(expected);
  });

  it.each([
    ['2026-12', 1, '2027-01'],
    ['2027-01', -1, '2026-12'],
  ])('shiftMonth(%s, %i) → %s', (month, amount, expected) => {
    expect(shiftMonth(month, amount)).toBe(expected);
  });

  it('한 달 조회 범위는 그 달 1일부터 다음 달 1일 전까지', () => {
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2027-01-01' });
  });

  it('이번 달은 한국 시간 기준이다', () => {
    expect(currentKstMonth(new Date('2026-11-30T15:00:00Z'))).toBe('2026-12');
  });

  it.each([
    ['2026-10', '2026-10'],
    ['2026-13', '2026-12'],
    [null, '2026-12'],
    ['10월', '2026-12'],
  ])('?month=%s → %s (읽을 수 없으면 이번 달)', (value, expected) => {
    expect(monthFrom(value, new Date('2026-12-30T03:00:00Z'))).toBe(expected);
  });

  it('글자 표시', () => {
    expect(monthLabel('2026-10')).toBe('2026년 10월');
    expect(dayLabel('2026-10-01')).toBe('10월 1일 (목)');
  });

  it.each([
    ['2026-10-01T00:00:00+09:00', '2026-09-30T15:00:00Z', true],
    ['2026-10-01T00:00:00+09:00', '2026-10-01T00:00:00Z', false],
    [null, undefined, true],
    ['2026-10-01T00:00:00+09:00', null, false],
  ])('sameInstant(%s, %s) → %s', (a, b, expected) => {
    expect(sameInstant(a, b)).toBe(expected);
  });
});

describe('scheduleTimeText', () => {
  it.each([
    ['종일 하루', true, '2026-09-30T00:00:00+09:00', '2026-10-01T00:00:00+09:00', '하루 종일'],
    ['종일 여러 날(종료 0시는 전날까지)', true, '2026-10-20T00:00:00+09:00', '2026-10-25T00:00:00+09:00', '10.20 ~ 10.24'],
    ['같은 날 시간', false, '2026-10-01T10:00:00+09:00', '2026-10-01T14:00:00+09:00', '10:00–14:00'],
    ['다른 날 끝', false, '2026-10-01T23:00:00+09:00', '2026-10-02T01:00:00+09:00', '23:00 ~ 10.2 01:00'],
    ['끝 없음', false, '2026-10-08T14:00:00+09:00', null, '14:00'],
  ])('%s', (_name, allDay, startAt, endAt, expected) => {
    expect(scheduleTimeText({ allDay, startAt, endAt })).toBe(expected);
  });
});

describe('groupSchedulesByDate', () => {
  it('한국 시간 시작 날짜별로 묶고 순서를 지킨다', () => {
    const items = [
      { id: 1, startAt: '2026-09-30T15:00:00Z' },
      { id: 2, startAt: '2026-10-01T10:00:00+09:00' },
      { id: 3, startAt: '2026-10-02T00:00:00+09:00' },
    ];
    expect(groupSchedulesByDate(items).map(([date, group]) => [date, group.map((item) => item.id)])).toEqual([
      ['2026-10-01', [1, 2]],
      ['2026-10-02', [3]],
    ]);
  });
});
