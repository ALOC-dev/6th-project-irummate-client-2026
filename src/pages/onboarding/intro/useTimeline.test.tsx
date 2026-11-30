import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTimeline } from './useTimeline';

const DELAYS = [300, 500] as const;

describe('useTimeline', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it.each([
    [0, -1],
    [100, 0],
    [400, 1],
    [900, 2],
  ])('켜진 뒤 %ims에는 %i단계', (ms, expected) => {
    const { result } = renderHook(() => useTimeline(true, DELAYS));
    act(() => { vi.advanceTimersByTime(ms); });
    expect(result.current).toBe(expected);
  });

  it('꺼지면 -1로 돌아간다', () => {
    const { result, rerender } = renderHook(({ on }) => useTimeline(on, DELAYS), { initialProps: { on: true } });
    act(() => { vi.advanceTimersByTime(900); });
    rerender({ on: false });
    expect(result.current).toBe(-1);
  });

  it('움직임 줄이기면 바로 마지막 단계', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result } = renderHook(() => useTimeline(true, DELAYS));
    expect(result.current).toBe(2);
  });
});
