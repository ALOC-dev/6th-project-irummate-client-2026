// 푸시 어댑터가 웹에서는 플러그인을 부르지 않고, 앱에서는 권한·토큰·알림 데이터를 앱 모양으로 바꾸는지 확인한다. 플러그인은 가짜로 바꾼다.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  platform: 'ios' as 'web' | 'android' | 'ios',
  listeners: new Map<string, (event: unknown) => void>(),
  remove: vi.fn(),
}));

vi.mock('./isNative', () => ({
  runtime: {
    isNative: () => state.platform !== 'web',
    platform: () => state.platform,
  },
}));

const FirebaseMessaging = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  getToken: vi.fn(),
  deleteToken: vi.fn(),
  addListener: vi.fn(),
}));

const AppSettings = vi.hoisted(() => ({ openNotifications: vi.fn() }));

vi.mock('@capacitor/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@capacitor/core')>()),
  registerPlugin: (name: string) => (name === 'AppSettings' ? AppSettings : FirebaseMessaging),
}));

let push: typeof import('./push').push;

beforeAll(async () => {
  vi.resetModules();
  ({ push } = await import('./push'));
});

beforeEach(() => {
  state.platform = 'ios';
  state.listeners.clear();
  vi.clearAllMocks();
  FirebaseMessaging.addListener.mockImplementation((name: string, listener: (event: unknown) => void) => {
    state.listeners.set(name, listener);
    return Promise.resolve({ remove: state.remove });
  });
});

describe('push 어댑터', () => {
  it('웹에서는 플러그인을 부르지 않고 권한 없음으로 답한다', async () => {
    state.platform = 'web';

    expect(await push.checkPermission()).toBe('denied');
    expect(await push.requestPermission()).toBe('denied');
    expect(await push.getToken()).toBeNull();
    await push.deleteToken();
    expect(FirebaseMessaging.deleteToken).not.toHaveBeenCalled();
    push.onTap(() => {});
    expect(FirebaseMessaging.checkPermissions).not.toHaveBeenCalled();
    expect(FirebaseMessaging.addListener).not.toHaveBeenCalled();
  });

  it.each([
    ['granted', 'granted'],
    ['denied', 'denied'],
    ['prompt', 'prompt'],
    ['prompt-with-rationale', 'prompt'],
  ] as const)('플러그인 권한 %s를 %s로 읽는다', async (receive, expected) => {
    FirebaseMessaging.checkPermissions.mockResolvedValue({ receive });

    expect(await push.checkPermission()).toBe(expected);
  });

  it('권한 요청에서 허용이 아니면 거부로 답한다', async () => {
    FirebaseMessaging.requestPermissions.mockResolvedValue({ receive: 'prompt' });

    expect(await push.requestPermission()).toBe('denied');
  });

  it('빈 토큰은 없음으로 바꾼다', async () => {
    FirebaseMessaging.getToken.mockResolvedValue({ token: '' });
    expect(await push.getToken()).toBeNull();

    FirebaseMessaging.getToken.mockResolvedValue({ token: 'fcm-token' });
    expect(await push.getToken()).toBe('fcm-token');
  });

  it('알림을 누르면 서버 데이터에서 종류와 이동 대상을 꺼낸다', () => {
    const handler = vi.fn();
    push.onTap(handler);

    state.listeners.get('notificationActionPerformed')?.({
      actionId: 'tap',
      notification: { id: '1', data: { type: 'CHAT_MESSAGE', targetType: 'CHAT_ROOM', targetId: '42', extra: 1 } },
    });

    expect(handler).toHaveBeenCalledWith({ type: 'CHAT_MESSAGE', targetType: 'CHAT_ROOM', targetId: '42' });
  });

  it('데이터가 없거나 문자열이 아니면 빈 종류로 넘긴다', () => {
    const handler = vi.fn();
    push.onReceive(handler);

    state.listeners.get('notificationReceived')?.({ notification: { id: '1' } });
    state.listeners.get('notificationReceived')?.({ notification: { id: '2', data: { type: 3, targetId: '' } } });

    expect(handler).toHaveBeenNthCalledWith(1, { type: '' });
    expect(handler).toHaveBeenNthCalledWith(2, { type: '', targetType: undefined, targetId: undefined });
  });

  it('기기 알림 설정 화면을 열고, 웹이거나 열지 못하면 false로 답한다', async () => {
    AppSettings.openNotifications.mockResolvedValueOnce({ opened: true });
    expect(await push.openSettings()).toBe(true);

    AppSettings.openNotifications.mockRejectedValueOnce(new Error('not implemented'));
    expect(await push.openSettings()).toBe(false);

    state.platform = 'web';
    expect(await push.openSettings()).toBe(false);
    expect(AppSettings.openNotifications).toHaveBeenCalledTimes(2);
  });

  it('토큰 갱신을 넘기고, 구독을 풀면 플러그인 구독도 지운다', async () => {
    const handler = vi.fn();
    const off = push.onTokenRefresh(handler);

    state.listeners.get('tokenReceived')?.({ token: 'new-token' });
    expect(handler).toHaveBeenCalledWith('new-token');

    await Promise.resolve();
    off();
    expect(state.remove).toHaveBeenCalledTimes(1);
  });
});
