import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { kstToday } from '../model/kstDate';
import { matchingPhase } from '../model/matchingPhase';
import { msUntilNextKstMidnight, useKstNow } from './useKstNow';

describe('msUntilNextKstMidnight', () => {
  it.each([
    // 한국 23:59:30 → 30초 + 여유 1초
    ['2026-12-02T14:59:30Z', 31_000],
    // 한국 00:00:00 → 하루 + 여유 1초
    ['2026-12-02T15:00:00Z', 24 * 60 * 60 * 1000 + 1000],
  ])('%s → %d ms', (iso, expected) => {
    expect(msUntilNextKstMidnight(new Date(iso))).toBe(expected);
  });
});

describe('useKstNow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('앱을 켜 둔 채 한국 자정을 넘기면 오늘 날짜로 바뀐다', () => {
    vi.setSystemTime(new Date('2026-12-02T14:59:30Z')); // 한국 12-02 23:59:30
    const { result } = renderHook(() => useKstNow());
    expect(kstToday(result.current)).toBe('2026-12-02');

    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(kstToday(result.current)).toBe('2026-12-03');
  });

  it('백그라운드에서 자정을 넘긴 뒤 앱으로 돌아오면 오늘 날짜로 바뀐다', () => {
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z')); // 한국 12-02 19:00
    const { result } = renderHook(() => useKstNow());

    // 타이머는 울리지 않은 채 시간만 지남(백그라운드)
    vi.setSystemTime(new Date('2026-12-03T01:00:00Z')); // 한국 12-03 10:00
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(kstToday(result.current)).toBe('2026-12-03');
  });

  it('같은 날 백그라운드에서 경계 시각을 넘긴 뒤 돌아오면 지금 단계로 바뀐다', () => {
    const period = { surveyStartDate: '2026-12-01T09:00', matchStartDate: '2026-12-02T09:00', matchEndDate: '2026-12-02T18:00' };
    vi.setSystemTime(new Date('2026-12-02T08:50:00Z')); // 한국 12-02 17:50
    const { result } = renderHook(() => useKstNow());
    expect(matchingPhase(period, result.current)).toBe('matching');

    // 타이머는 울리지 않은 채 시간만 지남(백그라운드)
    vi.setSystemTime(new Date('2026-12-02T09:30:00Z')); // 한국 12-02 18:30
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(matchingPhase(period, result.current)).toBe('ended');
  });

  it('같은 분 안에 돌아오면 값을 바꾸지 않는다(다시 그리지 않음)', () => {
    vi.setSystemTime(new Date('2026-12-02T01:00:05Z'));
    const { result } = renderHook(() => useKstNow());
    const first = result.current;

    vi.setSystemTime(new Date('2026-12-02T01:00:50Z'));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current).toBe(first);
  });
});
