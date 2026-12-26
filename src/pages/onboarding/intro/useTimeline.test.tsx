import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLoopTimeline, useTimeline } from './useTimeline';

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

const TIMES = [100, 400] as const;

describe('useLoopTimeline', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('정한 시각마다 단계가 오르고, 한 바퀴가 끝나면 처음부터 다시 돈다', () => {
    const { result } = renderHook(() => useLoopTimeline(true, TIMES, 1000, 1));
    expect(result.current).toEqual({ step: -1, cycle: 0 });
    act(() => { vi.advanceTimersByTime(450); });
    expect(result.current).toEqual({ step: 1, cycle: 0 });
    act(() => { vi.advanceTimersByTime(600); });
    expect(result.current).toEqual({ step: -1, cycle: 1 });
    act(() => { vi.advanceTimersByTime(100); });
    expect(result.current.step).toBe(0);
  });

  it('꺼지면 -1로 돌아가고 장면을 새로 그린다', () => {
    const { result, rerender } = renderHook(({ on }) => useLoopTimeline(on, TIMES, 1000, 1), { initialProps: { on: true } });
    act(() => { vi.advanceTimersByTime(450); });
    rerender({ on: false });
    expect(result.current).toEqual({ step: -1, cycle: 1 });
  });

  it('움직임 줄이기면 still 단계에 멈춘다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result } = renderHook(() => useLoopTimeline(true, TIMES, 1000, 1));
    act(() => { vi.advanceTimersByTime(5000); });
    expect(result.current.step).toBe(1);
  });
});
