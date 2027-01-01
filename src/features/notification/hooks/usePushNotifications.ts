import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { appLifecycle, push, runtime, type PushPayload, type PushPermission } from '@shared/platform';

import { isForCurrentChatRoom, pushTargetPath } from '../model/pushTarget';
import { syncPushDevice } from '../model/pushRegistration';
import { notificationKeys } from './useNotifications';

// 권한을 한 번 물었다는 기기 표시. 거절한 사람에게 실행할 때마다 다시 묻지 않는다.
const PERMISSION_ASKED_KEY = 'irummate.pushPermissionAsked';

function markAsked(): boolean {
  try {
    if (window.localStorage.getItem(PERMISSION_ASKED_KEY)) return false;
    window.localStorage.setItem(PERMISSION_ASKED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export interface UsePushNotificationsOptions {
  // 로그인하고 가입을 마쳐 앱 본 화면을 쓸 수 있는 상태인지. 이때만 권한을 묻고 기기 토큰을 등록하고 알림 화면으로 옮긴다.
  active: boolean;
  pathname: string;
  navigate(to: string): void;
}

// 기기 푸시를 앱에 잇는다(이슈 #161). app의 PlatformBridge가 한 번 부른다.
// - 가입을 마치면 권한을 한 번 묻고, 허용했으면 기기 토큰을 서버에 등록한다. 토큰이 바뀌거나 앱에 돌아오면 다시 맞춘다.
// - 알림을 눌러 앱을 열면 로그인 상태가 복구된 뒤 그 화면으로 간다.
// - 앱을 보고 있을 때 알림이 오면 알림 목록·안 읽은 개수를 다시 받는다. 보고 있는 채팅방의 메시지는 실시간 연결이 먼저 보여 준다.
export function usePushNotifications({ active, pathname, navigate }: UsePushNotificationsOptions): void {
  const queryClient = useQueryClient();
  const latest = useRef({ active, pathname, navigate });
  const pendingTap = useRef<PushPayload | null>(null);
  useEffect(() => {
    latest.current = { active, pathname, navigate };
  });

  useEffect(() => {
    const unsubscribeTap = push.onTap((payload) => {
      if (latest.current.active) latest.current.navigate(pushTargetPath(payload));
      else pendingTap.current = payload;
    });
    const unsubscribeReceive = push.onReceive((payload) => {
      if (isForCurrentChatRoom(payload, latest.current.pathname)) return;
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    });
    const unsubscribeToken = push.onTokenRefresh((token) => {
      if (latest.current.active) void syncPushDevice(token);
    });
    const unsubscribeResume = appLifecycle.onResume(() => {
      if (latest.current.active) void syncPushDevice();
    });
    return () => {
      unsubscribeTap();
      unsubscribeReceive();
      unsubscribeToken();
      unsubscribeResume();
    };
  }, [queryClient]);

  useEffect(() => {
    if (!active) return;
    if (pendingTap.current) {
      navigate(pushTargetPath(pendingTap.current));
      pendingTap.current = null;
    }
    if (!runtime.isNative()) return;
    void (async () => {
      if ((await push.checkPermission()) === 'prompt' && markAsked()) await push.requestPermission();
      await syncPushDevice();
    })();
  }, [active, navigate]);
}

export interface DevicePushPermission {
  // 아직 읽는 중이면 null
  permission: PushPermission | null;
  // 기기 설정의 이 앱 알림 화면을 연다. 열지 못하면 false.
  openSettings(): Promise<boolean>;
}

// 알림 설정 화면용: 기기 알림 권한. 웹은 기기 권한이 없어 허용으로 본다. 기기 설정에서 바꾸고 돌아오면 다시 읽는다.
export function useDevicePushPermission(): DevicePushPermission {
  const native = runtime.isNative();
  const [permission, setPermission] = useState<PushPermission | null>(native ? null : 'granted');

  useEffect(() => {
    if (!native) return;
    let alive = true;
    const read = () => {
      void push.checkPermission().then((value) => {
        if (alive) setPermission(value);
      });
    };
    read();
    const unsubscribe = appLifecycle.onResume(read);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [native]);

  const openSettings = useCallback(() => push.openSettings(), []);
  return { permission, openSettings };
}
