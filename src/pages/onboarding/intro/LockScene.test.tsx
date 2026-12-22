import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LockScene } from './LockScene';

// 잠금이 끝나면 아래 체크 표시가 켜진다(CheckMark는 장면의 마지막 svg).
function checkMark(container: HTMLElement) {
  const svgs = container.querySelectorAll('svg');
  return svgs[svgs.length - 1];
}

describe('LockScene', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('장에 들어오고 1.7초 뒤 스스로 잠그고, 장을 벗어나면 처음으로 돌아간다', () => {
    const { container, rerender } = render(<LockScene active locked={false} />);
    act(() => { vi.advanceTimersByTime(1600); });
    expect(checkMark(container)).toHaveClass('scale-60');

    // 자동 잠금이 켜진 뒤에 열쇠 움직임 타이머가 걸리므로 시간을 나눠 흘린다.
    act(() => { vi.advanceTimersByTime(200); });
    act(() => { vi.advanceTimersByTime(1100); });
    expect(checkMark(container)).toHaveClass('scale-100');

    rerender(<LockScene active={false} locked={false} />);
    expect(checkMark(container)).toHaveClass('scale-60');
  });

  it('시작하기를 누르면 기다리지 않고 바로 잠근다', () => {
    const { container } = render(<LockScene active locked />);
    act(() => { vi.advanceTimersByTime(1100); });
    expect(checkMark(container)).toHaveClass('scale-100');
  });

  it('움직임 줄이기면 처음부터 잠긴 모습이다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { container } = render(<LockScene active locked={false} />);
    expect(checkMark(container)).toHaveClass('scale-100');
  });
});
