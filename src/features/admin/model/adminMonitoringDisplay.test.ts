import { describe, expect, it } from 'vitest';

import type { MonitoringSummary } from '../api/adminMonitoringApi';
import { chatMetrics, formatAdminDateTime, formatCount, matchingMetrics } from './adminMonitoringDisplay';

const summary: MonitoringSummary = {
  matching: { heartSent: 1, heartMatched: 2, confirmPending: 3, finalConfirmed: 4, closed: 5 },
  chat: { totalRooms: 6, openRooms: 7, closedRooms: 8, totalMessages: 9, messagesToday: 10 },
  updatedAt: null,
};

describe('지표 카드', () => {
  it('매칭 5개를 서버 필드 순서대로 이름과 짝짓는다', () => {
    expect(matchingMetrics(summary)).toEqual([
      { label: '보낸 하트', value: 1 },
      { label: '하트 매칭', value: 2 },
      { label: '확정 대기', value: 3 },
      { label: '최종 확정', value: 4 },
      { label: '종료된 매칭', value: 5 },
    ]);
  });

  it('채팅 5개를 서버 필드 순서대로 이름과 짝짓는다', () => {
    expect(chatMetrics(summary)).toEqual([
      { label: '전체 채팅방', value: 6 },
      { label: '열린 채팅방', value: 7 },
      { label: '닫힌 채팅방', value: 8 },
      { label: '전체 메시지', value: 9 },
      { label: '오늘 메시지', value: 10 },
    ]);
  });
});

describe('표시', () => {
  it.each<[number, string]>([
    [0, '0'],
    [999, '999'],
    [2310, '2,310'],
    [1234567, '1,234,567'],
  ])('수 %d → %s', (value, expected) => {
    expect(formatCount(value)).toBe(expected);
  });

  it.each<[string | null, string]>([
    ['2026-12-29T09:05:30', '2026.12.29 09:05'],
    ['2026-12-29T09:05:30.123456', '2026.12.29 09:05'],
    ['2026-12-29', '-'],
    ['어제', '-'],
    [null, '-'],
  ])('시각 %s → %s', (value, expected) => {
    expect(formatAdminDateTime(value)).toBe(expected);
  });
});
