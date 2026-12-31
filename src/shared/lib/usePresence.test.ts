import { act, renderHook } from '@testing-library/react';
import type { AnimationEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { usePresence } from './usePresence';

function animationEnd(): AnimationEvent<HTMLElement> {
  const element = document.createElement('div');
  return { target: element, currentTarget: element } as unknown as AnimationEvent<HTMLElement>;
}

function enableAnimations(reduced = false) {
  Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: () => [] });
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduced && query.includes('reduce') }) as MediaQueryList);
}

afterEach(() => {
  delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('usePresence', () => {
  it('애니메이션을 못 쓰는 곳(테스트 환경)에서는 닫으면 바로 치운다', () => {
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    expect(result.current).toMatchObject({ present: true, closing: false });
    rerender({ open: false });
    expect(result.current).toMatchObject({ present: false, closing: false });
  });

  it('닫으면 닫히는 중으로 남았다가, 그 요소의 애니메이션이 끝나면 치운다', () => {
    enableAnimations();
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    rerender({ open: false });
    expect(result.current).toMatchObject({ present: true, closing: true });

    // 안쪽 요소의 애니메이션이 끝난 알림(target ≠ currentTarget)은 무시한다.
    const child = { target: document.createElement('span'), currentTarget: document.createElement('div') };
    act(() => result.current.onAnimationEnd(child as unknown as AnimationEvent<HTMLElement>));
    expect(result.current.present).toBe(true);

    act(() => result.current.onAnimationEnd(animationEnd()));
    expect(result.current).toMatchObject({ present: false, closing: false });
  });

  it('끝났다는 알림이 오지 않아도 잠시 뒤에는 치운다', () => {
    enableAnimations();
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    rerender({ open: false });
    act(() => vi.advanceTimersByTime(400));
    expect(result.current.present).toBe(false);
  });

  it('닫히는 중에 다시 열면 그대로 열린 상태로 돌아간다', () => {
    enableAnimations();
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    rerender({ open: false });
    rerender({ open: true });
    expect(result.current).toMatchObject({ present: true, closing: false });
  });

  it('동작 줄이기 설정이면 기다리지 않는다', () => {
    enableAnimations(true);
    const { result, rerender } = renderHook(({ open }) => usePresence(open), { initialProps: { open: true } });
    rerender({ open: false });
    expect(result.current.present).toBe(false);
  });
});
