import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MailButton } from './MailButton';

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'animate');
  vi.unstubAllGlobals();
});

// 움직임을 끝낼 때까지 멈춰 둔다.
function stubAnimate() {
  const finishers: (() => void)[] = [];
  Element.prototype.animate = vi.fn(() => ({
    finished: new Promise<void>((resolve) => { finishers.push(resolve); }),
  })) as unknown as Element['animate'];
  return () => act(async () => { finishers.forEach((finish) => finish()); });
}

describe('MailButton', () => {
  it('움직일 수 없으면 바로 화면을 옮긴다', async () => {
    const onOpen = vi.fn();
    render(<MailButton label="채팅" onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: '채팅' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.mail-open')).toBeNull();
  });

  it('움직임 줄이기 설정이면 봉투를 열지 않고 바로 옮긴다', async () => {
    stubAnimate();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const onOpen = vi.fn();
    render(<MailButton label="채팅" onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: '채팅' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('배경이 덮은 뒤 한 번만 옮기고, 끝나면 덮개를 치운다', async () => {
    const finish = stubAnimate();
    const { unmount } = render(<MailButton label="채팅" onOpen={() => { onOpen(); unmount(); }} />);
    const onOpen = vi.fn();
    const button = screen.getByRole('button', { name: '채팅' });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(onOpen).not.toHaveBeenCalled();
    expect(document.querySelectorAll('.mail-open')).toHaveLength(1);

    await finish();
    expect(onOpen).toHaveBeenCalledTimes(1);
    await vi.waitFor(async () => {
      await finish();
      expect(document.querySelector('.mail-open')).toBeNull();
    });
  });

  it('여는 동안 화면을 떠나면 옮기지 않는다', async () => {
    const finish = stubAnimate();
    const onOpen = vi.fn();
    const { unmount } = render(<MailButton label="채팅" onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: '채팅' }));
    unmount();
    await vi.waitFor(async () => {
      await finish();
      expect(document.querySelector('.mail-open')).toBeNull();
    });
    expect(onOpen).not.toHaveBeenCalled();
  });
});
