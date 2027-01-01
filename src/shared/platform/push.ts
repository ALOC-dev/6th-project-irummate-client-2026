import type { Unsubscribe } from './types';

// 서버 FCM 데이터(data)의 모양. targetType·targetId는 알림을 눌렀을 때 갈 화면을 정한다(이슈 #161).
export interface PushPayload {
  type: string;
  targetType?: string;
  targetId?: string;
}

// granted: 허용. denied: 거부(기기 설정에서만 바꿀 수 있음). prompt: 아직 묻지 않음.
export type PushPermission = 'granted' | 'denied' | 'prompt';

// 푸시 권한·기기 토큰·수신·탭 구독. 네이티브 플러그인(Firebase Messaging)을 붙이기 전이라 지금은 모든 기기에서 아무것도 하지 않는다.
// 플러그인을 붙이면 이 파일만 바꾼다. 토큰은 iOS에서도 APNs 토큰이 아니라 FCM 등록 토큰이어야 한다.
// 토큰 서버 등록, 권한을 묻는 시점, 알림 종류 해석은 features/notification이 한다.
export const push = {
  async requestPermission(): Promise<'granted' | 'denied'> {
    return 'denied';
  },
  // 묻지 않고 지금 권한만 읽는다. 웹과 플러그인이 없는 앱은 denied다.
  async checkPermission(): Promise<PushPermission> {
    return 'denied';
  },
  async getToken(): Promise<string | null> {
    return null;
  },
  // FCM이 토큰을 새로 발급하면 부른다.
  onTokenRefresh(_handler: (token: string) => void): Unsubscribe {
    return () => {};
  },
  // 앱을 보고 있을 때 도착한 알림
  onReceive(_handler: (payload: PushPayload) => void): Unsubscribe {
    return () => {};
  },
  // 시스템 알림을 눌러 앱을 열거나 돌아왔을 때
  onTap(_handler: (payload: PushPayload) => void): Unsubscribe {
    return () => {};
  },
  // 기기의 이 앱 알림 설정 화면을 연다. 열지 못하면 false.
  async openSettings(): Promise<boolean> {
    return false;
  },
};
