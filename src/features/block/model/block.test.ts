import { describe, expect, it } from 'vitest';

import { formatBlockedDate, toBlockedUser } from './block';

const now = new Date(2026, 11, 30);

describe('차단 목록 변환', () => {
  it('올해는 월·일만, 지난해는 연도까지 보인다', () => {
    expect(formatBlockedDate('2026-12-05T10:00:00', now)).toBe('12.05');
    expect(formatBlockedDate('2025-01-29T10:00:00', now)).toBe('2025.1.29');
    expect(formatBlockedDate('날짜아님', now)).toBe('');
  });

  it('탈퇴한 사용자는 이름을 비운다', () => {
    expect(toBlockedUser({ userId: 'u1', nickname: '남은이름', withdrawn: true, createdAt: '2026-12-08T10:00:00' }, now))
      .toEqual({ userId: 'u1', name: null, blockedOn: '12.08' });
  });
});
