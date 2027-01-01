import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { push, runtime } from '@shared/platform';
import { renderWithQuery } from '@test/renderWithQuery';

import NotificationSettingsPage from './NotificationSettingsPage';

const NAME = '이 기기에서 푸시 알림 받기';
const open = () => renderWithQuery([{ path: paths.notificationSettings, element: <NotificationSettingsPage /> }], paths.notificationSettings);

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('알림 설정의 이 기기 알림', () => {
  it('권한을 묻기 전이면 기기 설정 안내 없이 꺼진 채로 보이고, 켜면 권한을 묻는다', async () => {
    vi.spyOn(runtime, 'isNative').mockReturnValue(true);
    const check = vi.spyOn(push, 'checkPermission').mockResolvedValue('prompt');
    vi.spyOn(push, 'requestPermission').mockImplementation(async () => {
      check.mockResolvedValue('granted');
      return 'granted';
    });
    open();

    const toggle = await screen.findByRole('switch', { name: NAME });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '기기 알림 국외 이전 및 해제 방법 보기' })).toHaveAttribute('href', `${paths.policy('privacy')}#device-push`);
    await userEvent.click(toggle);

    await waitFor(() => expect(screen.getByRole('switch', { name: NAME })).toHaveAttribute('aria-checked', 'true'));
  });

  it('신청한 뒤 기기 설정에서 껐으면 신청을 해제할 수 있고, 해제하면 다시 켤 수 없다', async () => {
    vi.spyOn(runtime, 'isNative').mockReturnValue(true);
    vi.spyOn(runtime, 'platform').mockReturnValue('ios');
    vi.spyOn(push, 'checkPermission').mockResolvedValue('denied');
    const deleteToken = vi.spyOn(push, 'deleteToken').mockResolvedValue();
    window.localStorage.setItem('irummate.pushOptIn', 'on');
    open();

    const toggle = await screen.findByRole('switch', { name: NAME });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(toggle);

    await waitFor(() => expect(deleteToken).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem('irummate.pushOptIn')).toBe('off');
    await waitFor(() => expect(screen.getByRole('switch', { name: NAME })).toBeDisabled());
  });

  it('신청하지 않았고 기기 설정에서 껐으면 켤 수 없고 안내를 보인다', async () => {
    vi.spyOn(runtime, 'isNative').mockReturnValue(true);
    vi.spyOn(push, 'checkPermission').mockResolvedValue('denied');
    open();

    expect(await screen.findByRole('switch', { name: NAME })).toBeDisabled();
    expect(screen.getByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).toBeInTheDocument();
  });

  it('웹에는 이 기기 항목이 없다', async () => {
    open();
    expect(await screen.findByRole('switch', { name: '푸시 알림 일시 중단' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: NAME })).not.toBeInTheDocument();
  });
});
