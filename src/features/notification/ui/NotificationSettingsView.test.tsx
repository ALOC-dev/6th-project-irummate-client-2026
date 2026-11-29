import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { getNotificationMockPreferences, resetNotificationMock } from '@test/msw/handlers/notification';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { NotificationSettingsView } from './NotificationSettingsView';

const icons = { back: <svg />, close: <svg /> };

async function renderSettings(deviceNotificationsEnabled?: boolean) {
  renderWithQuery([
    { path: paths.notificationSettings, element: <NotificationSettingsView icons={icons} deviceNotificationsEnabled={deviceNotificationsEnabled} /> },
  ], paths.notificationSettings);
  if (deviceNotificationsEnabled !== false) {
    await waitFor(() => expect(toggle('푸시 알림 일시 중단')).toBeEnabled());
  }
}

const toggle = (name: string) => screen.getByRole('switch', { name });

describe('NotificationSettingsView', () => {
  beforeEach(() => resetNotificationMock());

  it('기본 시안: 활동 알림과 마케팅은 켜져 있고 야간 혜택은 꺼져 있다', async () => {
    await renderSettings();
    expect(screen.getByRole('heading', { level: 1, name: '알림 설정' })).toBeInTheDocument();
    expect(screen.queryByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).not.toBeInTheDocument();
    expect(toggle('푸시 알림 일시 중단')).toHaveAttribute('aria-checked', 'false');
    for (const name of ['채팅', '매칭', '매이트', '생활관 공지', '마케팅 정보 수신']) {
      expect(toggle(name)).toHaveAttribute('aria-checked', 'true');
    }
    expect(toggle('야간 혜택 알림')).toHaveAttribute('aria-checked', 'false');
    expect(toggle('야간 혜택 알림')).toBeEnabled();
  });

  it('마케팅을 끄면 야간 혜택 알림도 꺼지고 누를 수 없다', async () => {
    await renderSettings();
    await userEvent.click(toggle('야간 혜택 알림'));
    expect(toggle('야간 혜택 알림')).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(toggle('마케팅 정보 수신'));
    expect(toggle('야간 혜택 알림')).toHaveAttribute('aria-checked', 'false');
    expect(toggle('야간 혜택 알림')).toBeDisabled();
  });

  it('일시 중단을 켜면 나머지 항목을 누를 수 없고 서버에 저장한다', async () => {
    await renderSettings();
    await userEvent.click(toggle('푸시 알림 일시 중단'));
    expect(toggle('채팅')).toBeDisabled();
    expect(toggle('마케팅 정보 수신')).toBeDisabled();
    await waitFor(() => expect(getNotificationMockPreferences().paused).toBe(true));
  });

  it('활동 알림을 바꾸면 서버 항목에 맞춰 저장한다(매이트는 매이트·모집 둘 다)', async () => {
    await renderSettings();
    await userEvent.click(toggle('매이트'));
    await userEvent.click(toggle('생활관 공지'));
    await waitFor(() => expect(getNotificationMockPreferences()).toMatchObject({ mate: false, recruitment: false, dormNotice: false }));
    expect(toggle('매이트')).toHaveAttribute('aria-checked', 'false');
  });

  it('저장에 실패하면 원래대로 되돌리고 알려 준다', async () => {
    await renderSettings();
    server.use(http.patch('*/api/notifications/preferences', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    await userEvent.click(toggle('채팅'));
    expect(await screen.findByRole('status')).toHaveTextContent('설정을 바꾸지 못했어요');
    await waitFor(() => expect(toggle('채팅')).toHaveAttribute('aria-checked', 'true'));
  });

  it('설정을 불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/notifications/preferences', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithQuery([
      { path: paths.notificationSettings, element: <NotificationSettingsView icons={icons} /> },
    ], paths.notificationSettings);
    expect(await screen.findByRole('alert')).toHaveTextContent('알림 설정을 불러오지 못했어요');
    expect(toggle('채팅')).toBeDisabled();
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(toggle('채팅')).toBeEnabled());
  });

  it('기기 알림 꺼짐 시안: 안내를 보여주고 닫을 수 있다', async () => {
    await renderSettings(false);
    expect(screen.getByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).toBeInTheDocument();
    expect(toggle('채팅')).toHaveAttribute('aria-checked', 'false');
    expect(toggle('야간 혜택 알림')).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: '설정으로 이동' }));
    expect(screen.getByRole('status')).toHaveTextContent('기기 설정 열기는 준비 중이에요');
    await userEvent.click(screen.getByRole('button', { name: '안내 닫기' }));
    expect(screen.queryByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).not.toBeInTheDocument();
  });
});
