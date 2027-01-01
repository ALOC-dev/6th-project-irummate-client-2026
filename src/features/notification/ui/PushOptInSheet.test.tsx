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

const sheet = () => screen.queryByRole('dialog', { name: '중요한 소식을 알림으로 받아 보세요' });

describe('PushOptInSheet', () => {
  it('나중에를 고르면 권한을 묻지 않고, 다음에 다시 나오지 않는다', async () => {
    const request = vi.spyOn(push, 'requestPermission');
    const view = render(<PushOptInSheet active onOpenPrivacyPolicy={() => {}} />);
    expect(sheet()).toHaveTextContent('Google(Firebase Cloud Messaging)');
    await userEvent.click(screen.getByRole('button', { name: '나중에' }));
    expect(pushOptIn.get()).toBe('off');
    expect(request).not.toHaveBeenCalled();
    view.unmount();

    render(<PushOptInSheet active onOpenPrivacyPolicy={() => {}} />);
    expect(sheet()).not.toBeInTheDocument();
  });

  it('알림 받기를 고르면 그때 권한을 묻는다', async () => {
    const request = vi.spyOn(push, 'requestPermission').mockResolvedValue('denied');
    render(<PushOptInSheet active onOpenPrivacyPolicy={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: '알림 받기' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(pushOptIn.get()).toBe('on');
  });

  it('처리방침을 열 수 있고, 고르기 전이면 선택으로 치지 않는다', async () => {
    const open = vi.fn();
    render(<PushOptInSheet active onOpenPrivacyPolicy={open} />);
    await userEvent.click(screen.getByRole('button', { name: '개인정보 처리방침 보기' }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(pushOptIn.get()).toBeNull();
  });

  it('웹에서는 나오지 않는다', () => {
    vi.mocked(runtime.isNative).mockReturnValue(false);
    render(<PushOptInSheet active onOpenPrivacyPolicy={() => {}} />);
    expect(sheet()).not.toBeInTheDocument();
  });
});
