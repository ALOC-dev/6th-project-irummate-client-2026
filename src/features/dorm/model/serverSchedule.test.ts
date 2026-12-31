import { describe, expect, it } from 'vitest';

import { monthRange, toDormEvent, type ServerSchedule } from './serverSchedule';

function item(fields: Partial<ServerSchedule>): ServerSchedule {
  return { id: 1, title: '일정', category: 'OTHER', allDay: true, startAt: '2026-11-20T00:00:00+09:00', endAt: null, ...fields };
}

describe('monthRange', () => {
  it('그달 1일부터 다음 달 1일까지(해 넘김 포함)', () => {
    expect(monthRange({ year: 2026, month: 10 })).toEqual({ from: '2026-11-01', to: '2026-12-01' });
    expect(monthRange({ year: 2026, month: 11 })).toEqual({ from: '2026-12-01', to: '2027-01-01' });
  });
});

describe('toDormEvent', () => {
  it('하루 종일 여러 날 일정은 마지막 날(끝 다음 날 0시의 전날)까지다', () => {
    const event = toDormEvent(item({ id: 7, title: '동계 잔류 신청', category: 'APPLICATION', endAt: '2026-12-05T00:00:00+09:00', description: '앱에서 신청' }));
    expect(event).toEqual({ id: '7', date: '2026-11-20', endDate: '2026-12-04', title: '동계 잔류 신청', category: '신청', detail: '~12/4 · 앱에서 신청' });
    // 서버 안내 예: 12/1 00:00 ~ 12/8 00:00 → 12/1~12/7
    expect(toDormEvent(item({ startAt: '2026-12-01T00:00:00+09:00', endAt: '2026-12-08T00:00:00+09:00' }))?.endDate).toBe('2026-12-07');
  });

  it('끝이 없는 일정은 시작 시각만 보이고 그날 하루다', () => {
    const event = toDormEvent(item({ allDay: false, title: '합격 발표', category: 'RESULT', startAt: '2026-12-04T14:00:00+09:00', endAt: null }));
    expect(event).toEqual({ id: '1', date: '2026-12-04', title: '합격 발표', category: '행사', detail: '14:00' });
  });

  it('시각 있는 일정이 다음 날 0시에 끝나면 시작한 날 하루다', () => {
    const event = toDormEvent(item({ allDay: false, startAt: '2026-12-04T22:00:00+09:00', endAt: '2026-12-05T00:00:00+09:00' }));
    expect(event?.endDate).toBeUndefined();
    expect(event?.detail).toBe('22:00');
  });

  it('시각 있는 여러 날 일정은 끝나는 날까지다', () => {
    const event = toDormEvent(item({ allDay: false, startAt: '2026-12-01T10:00:00+09:00', endAt: '2026-12-03T18:00:00+09:00' }));
    expect(event).toMatchObject({ date: '2026-12-01', endDate: '2026-12-03', detail: '10:00 · ~12/3' });
  });

  it('번호나 시작 시각이 없으면 그리지 않는다', () => {
    expect(toDormEvent(item({ id: null }))).toBeNull();
    expect(toDormEvent(item({ startAt: undefined }))).toBeNull();
  });

  it('하루 종일 하루짜리는 끝 날짜를 붙이지 않는다', () => {
    expect(toDormEvent(item({ endAt: '2026-11-21T00:00:00+09:00' }))?.detail).toBeUndefined();
  });

  it('시각이 있으면 시간과 대상을 붙인다', () => {
    const event = toDormEvent(item({ allDay: false, startAt: '2026-10-01T10:00:00+09:00', endAt: '2026-10-01T14:00:00+09:00', audience: '3층' }));
    expect(event?.detail).toBe('10:00–14:00 · 3층');
    expect(toDormEvent(item({ allDay: false, startAt: '2026-10-06T23:59:00+09:00' }))?.detail).toBe('23:59');
  });

  it('분류는 지금 달력 색으로 바꾸고, 모르는 값은 생활로 둔다', () => {
    expect(toDormEvent(item({ category: 'PAYMENT' }))?.category).toBe('신청');
    expect(toDormEvent(item({ category: 'RESULT' }))?.category).toBe('행사');
    expect(toDormEvent(item({ category: 'MOVE_IN' }))?.category).toBe('생활');
    expect(toDormEvent(item({ category: 'NEW_KIND' as ServerSchedule['category'] }))?.category).toBe('생활');
  });
});
