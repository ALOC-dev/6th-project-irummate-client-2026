import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PullToRefresh } from './PullToRefresh';

afterEach(() => {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  vi.useRealTimers();
});

function setup() {
  const onRefresh = vi.fn(() => Promise.resolve());
  render(<PullToRefresh onRefresh={onRefresh}><p>내용</p></PullToRefresh>);
  return { onRefresh, target: screen.getByText('내용') };
}

const at = (clientX: number, clientY: number) => ({ touches: [{ clientX, clientY }] });

/** 당긴다. 브라우저 기본 동작을 막았으면 true */
function pull(target: HTMLElement, dx: number, dy: number) {
  fireEvent.touchStart(target, at(200, 200));
  const prevented = !fireEvent.touchMove(target, at(200 + dx, 200 + dy));
  fireEvent.touchEnd(target, { touches: [] });
  return prevented;
}

describe('PullToRefresh', () => {
  it('맨 위에서 충분히 당겼다 놓으면 새로고침하고, 끝나면 제자리로 돌아온다', async () => {
    vi.useFakeTimers();
    const { onRefresh, target } = setup();
    expect(pull(target, 0, 160)).toBe(true);
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(target.parentElement).toHaveAttribute('aria-busy', 'true');

    // 도는 동안 다시 당겨도 겹쳐 부르지 않는다.
    pull(target, 0, 160);
    expect(onRefresh).toHaveBeenCalledOnce();

    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(target.parentElement).not.toHaveAttribute('aria-busy');
    expect(target.parentElement!.style.transform).toBe('');
  });

  it.each([
    ['조금만 당기면', 0, 60],
    ['옆으로 밀면', 160, 100],
    ['위로 밀면', 0, -160],
  ])('%s 새로고침하지 않는다', (_, dx, dy) => {
    const { onRefresh, target } = setup();
    pull(target, dx, dy);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('맨 위가 아니거나 시트가 열려 있으면 평소대로 스크롤된다', () => {
    const { onRefresh, target } = setup();
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 40 });
    expect(pull(target, 0, 160)).toBe(false);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    render(<div role="dialog" aria-modal="true" />);
    expect(pull(target, 0, 160)).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
