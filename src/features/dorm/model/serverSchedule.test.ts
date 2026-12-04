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
  it('시작한 날에 두고, 하루 종일 여러 날 일정은 마지막 날(끝 다음 날 0시의 전날)을 붙인다', () => {
    const event = toDormEvent(item({ id: 7, title: '동계 잔류 신청', category: 'APPLICATION', endAt: '2026-12-05T00:00:00+09:00', description: '앱에서 신청' }));
    expect(event).toEqual({ id: '7', date: '2026-11-20', title: '동계 잔류 신청', category: '신청', detail: '~12/4 · 앱에서 신청' });
  });

  it('하루 종일 하루짜리는 끝 날짜를 붙이지 않는다', () => {
    expect(toDormEvent(item({ endAt: '2026-11-21T00:00:00+09:00' })).detail).toBeUndefined();
  });

  it('시각이 있으면 시간과 대상을 붙인다', () => {
    const event = toDormEvent(item({ allDay: false, startAt: '2026-10-01T10:00:00+09:00', endAt: '2026-10-01T14:00:00+09:00', audience: '3층' }));
    expect(event.detail).toBe('10:00–14:00 · 3층');
    expect(toDormEvent(item({ allDay: false, startAt: '2026-10-06T23:59:00+09:00' })).detail).toBe('23:59');
  });

  it('분류는 지금 달력 색으로 바꾸고, 모르는 값은 생활로 둔다', () => {
    expect(toDormEvent(item({ category: 'PAYMENT' })).category).toBe('신청');
    expect(toDormEvent(item({ category: 'RESULT' })).category).toBe('행사');
    expect(toDormEvent(item({ category: 'MOVE_IN' })).category).toBe('생활');
    expect(toDormEvent(item({ category: 'NEW_KIND' })).category).toBe('생활');
  });
});
