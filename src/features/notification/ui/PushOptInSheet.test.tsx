import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { push, runtime } from '@shared/platform';

import { pushOptIn } from '../model/pushOptIn';
import { PushOptInSheet } from './PushOptInSheet';

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(runtime, 'isNative').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

const sheet = () => screen.queryByRole('dialog', { name: '이 기기에서 푸시 알림을 받을까요?' });

describe('PushOptInSheet', () => {
  it('나중에를 고르면 권한을 묻지 않고, 다음에 다시 나오지 않는다', async () => {
    const request = vi.spyOn(push, 'requestPermission');
    const view = render(<PushOptInSheet active onOpenTransferNotice={() => {}} />);
    expect(sheet()).toHaveTextContent('Google FCM');
    await userEvent.click(screen.getByRole('button', { name: '나중에' }));
    expect(pushOptIn.get()).toBe('off');
    expect(request).not.toHaveBeenCalled();
    view.unmount();

    render(<PushOptInSheet active onOpenTransferNotice={() => {}} />);
    expect(sheet()).not.toBeInTheDocument();
  });

  it('알림 받기를 고르면 그때 권한을 묻는다', async () => {
    const request = vi.spyOn(push, 'requestPermission').mockResolvedValue('denied');
    render(<PushOptInSheet active onOpenTransferNotice={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: '알림 받기' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(pushOptIn.get()).toBe('on');
  });

  it('국외 이전 안내를 열 수 있고, 고르기 전이면 선택으로 치지 않는다', async () => {
    const open = vi.fn();
    render(<PushOptInSheet active onOpenTransferNotice={open} />);
    await userEvent.click(screen.getByRole('button', { name: '국외 이전 자세히 보기' }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(pushOptIn.get()).toBeNull();
  });

  it('웹에서는 나오지 않는다', () => {
    vi.mocked(runtime.isNative).mockReturnValue(false);
    render(<PushOptInSheet active onOpenTransferNotice={() => {}} />);
    expect(sheet()).not.toBeInTheDocument();
  });
});
