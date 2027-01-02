import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail, ok } from '@test/msw/handlers/envelope';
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

  it('기본: 일시 중단은 꺼져 있고 활동 알림은 모두 켜져 있다', async () => {
    await renderSettings();
    expect(screen.getByRole('heading', { level: 1, name: '알림 설정' })).toBeInTheDocument();
    expect(screen.queryByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).not.toBeInTheDocument();
    expect(toggle('푸시 알림 일시 중단')).toHaveAttribute('aria-checked', 'false');
    for (const name of ['채팅', '매칭', '매이트', '생활관 공지']) {
      expect(toggle(name)).toHaveAttribute('aria-checked', 'true');
    }
  });

  it('광고성 알림이 없으므로 마케팅·야간 혜택 항목을 두지 않는다', async () => {
    await renderSettings();
    expect(screen.getAllByRole('switch')).toHaveLength(5);
    expect(screen.queryByText(/마케팅|혜택/)).not.toBeInTheDocument();
  });

  it('일시 중단을 켜면 나머지 항목을 누를 수 없고 서버에 저장한다', async () => {
    await renderSettings();
    await userEvent.click(toggle('푸시 알림 일시 중단'));
    for (const name of ['채팅', '매칭', '매이트', '생활관 공지']) expect(toggle(name)).toBeDisabled();
    await waitFor(() => expect(getNotificationMockPreferences().paused).toBe(true));
  });

  it('활동 알림을 바꾸면 서버 항목에 맞춰 저장한다(매이트는 매이트·모집 둘 다)', async () => {
    await renderSettings();
    await userEvent.click(toggle('매이트'));
    await userEvent.click(toggle('생활관 공지'));
    await waitFor(() => expect(getNotificationMockPreferences()).toMatchObject({ mate: false, recruitment: false, dormNotice: false }));
    expect(toggle('매이트')).toHaveAttribute('aria-checked', 'false');
  });

  it('연달아 바꾸면 늦게 온 앞 응답이 뒤에 바꾼 값을 덮지 않는다', async () => {
    await renderSettings();
    let calls = 0;
    server.use(http.patch('*/api/notifications/preferences', async ({ request }) => {
      calls += 1;
      const first = calls === 1;
      const patch = (await request.json()) as Record<string, boolean>;
      // 첫 요청은 그때의 서버 값(채팅만 꺼짐)을 늦게 돌려준다.
      const snapshot = { paused: false, chat: true, matching: true, mate: true, recruitment: true, dormNotice: true, ...(first ? {} : { chat: false }), ...patch };
      if (first) await delay(80);
      return ok(snapshot);
    }));
    await userEvent.click(toggle('채팅'));
    await userEvent.click(toggle('매칭'));
    await waitFor(() => expect(calls).toBe(2));
    await delay(120);
    expect(toggle('채팅')).toHaveAttribute('aria-checked', 'false');
    expect(toggle('매칭')).toHaveAttribute('aria-checked', 'false');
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
    await userEvent.click(screen.getByRole('button', { name: '설정으로 이동' }));
    expect(screen.getByRole('status')).toHaveTextContent('설정을 열지 못했어요. 휴대폰 설정에서 직접 열어 주세요');
    await userEvent.click(screen.getByRole('button', { name: '안내 닫기' }));
    expect(screen.queryByText(/휴대폰 설정에서 알림이 꺼져 있어요/)).not.toBeInTheDocument();
  });
});
