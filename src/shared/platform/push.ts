import type { FirebaseMessagingPlugin, Notification } from '@capacitor-firebase/messaging';
import { type PermissionState, registerPlugin } from '@capacitor/core';

import { runtime } from './isNative';
import { fromPluginListener } from './listen';
import type { Unsubscribe } from './types';

// 네이티브 플러그인만 연결한다. 패키지의 웹 구현은 firebase 웹 SDK가 있어야 해서 불러오지 않는다(웹은 아래에서 먼저 돌려보냄).
const FirebaseMessaging = registerPlugin<FirebaseMessagingPlugin>('FirebaseMessaging');

// 앱 안에 둔 플러그인(iOS·Android AppSettingsPlugin).
const AppSettings = registerPlugin<{ openNotifications(): Promise<{ opened: boolean }> }>('AppSettings');

// 서버 FCM 데이터(data)의 모양. targetType·targetId는 알림을 눌렀을 때 갈 화면을 정한다(이슈 #161).
export interface PushPayload {
  type: string;
  targetType?: string;
  targetId?: string;
}

// granted: 허용. denied: 거부(기기 설정에서만 바꿀 수 있음). prompt: 아직 묻지 않음.
export type PushPermission = 'granted' | 'denied' | 'prompt';

function toPermission(state: PermissionState): PushPermission {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt';
}

function readString(data: Record<string, unknown>, key: string): string | undefined {
  const value = data[key];
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function toPushPayload(notification: Notification): PushPayload {
  const data = notification.data;
  if (typeof data !== 'object' || data === null) return { type: '' };
  const record = data as Record<string, unknown>;
  return {
    type: readString(record, 'type') ?? '',
    targetType: readString(record, 'targetType'),
    targetId: readString(record, 'targetId'),
  };
}

// 푸시 권한·기기 토큰·수신·탭 구독. 앱(Android·iOS)은 Firebase Messaging 플러그인을 쓰고, 웹은 아무것도 하지 않는다(권한 denied).
// 토큰은 iOS에서도 APNs 토큰이 아니라 FCM 등록 토큰이다.
// 토큰 서버 등록, 권한을 묻는 시점, 알림 종류 해석은 features/notification이 한다.
export const push = {
  async requestPermission(): Promise<'granted' | 'denied'> {
    if (!runtime.isNative()) return 'denied';
    const { receive } = await FirebaseMessaging.requestPermissions();
    return receive === 'granted' ? 'granted' : 'denied';
  },
  // 묻지 않고 지금 권한만 읽는다.
  async checkPermission(): Promise<PushPermission> {
    if (!runtime.isNative()) return 'denied';
    const { receive } = await FirebaseMessaging.checkPermissions();
    return toPermission(receive);
  },
  async getToken(): Promise<string | null> {
    if (!runtime.isNative()) return null;
    const { token } = await FirebaseMessaging.getToken();
    return token || null;
  },
  // 이 기기의 FCM 토큰을 지운다(기기 알림 이용 해제). 다음 getToken이 새 토큰을 받는다.
  async deleteToken(): Promise<void> {
    if (!runtime.isNative()) return;
    await FirebaseMessaging.deleteToken();
  },
  // FCM이 토큰을 새로 발급하면 부른다.
  onTokenRefresh(handler: (token: string) => void): Unsubscribe {
    if (!runtime.isNative()) return () => {};
    return fromPluginListener(FirebaseMessaging.addListener('tokenReceived', ({ token }) => handler(token)));
  },
  // 앱을 보고 있을 때 도착한 알림. 이때 시스템 배너는 띄우지 않는다(capacitor.config.ts의 presentationOptions).
  onReceive(handler: (payload: PushPayload) => void): Unsubscribe {
    if (!runtime.isNative()) return () => {};
    return fromPluginListener(
      FirebaseMessaging.addListener('notificationReceived', ({ notification }) => handler(toPushPayload(notification))),
    );
  },
  // 시스템 알림을 눌러 앱을 열거나 돌아왔을 때. 앱이 꺼져 있다 열린 경우도 플러그인이 구독 전까지 보관했다 넘긴다.
  onTap(handler: (payload: PushPayload) => void): Unsubscribe {
    if (!runtime.isNative()) return () => {};
    return fromPluginListener(
      FirebaseMessaging.addListener('notificationActionPerformed', ({ notification }) =>
        handler(toPushPayload(notification)),
      ),
    );
  },
  // 기기 설정에서 이 앱의 알림 화면을 연다. 웹이거나 열지 못하면 false.
  async openSettings(): Promise<boolean> {
    if (!runtime.isNative()) return false;
    try {
      return (await AppSettings.openNotifications()).opened;
    } catch {
      return false;
    }
  },
};
