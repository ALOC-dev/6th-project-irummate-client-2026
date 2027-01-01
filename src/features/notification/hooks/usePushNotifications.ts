import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { appLifecycle, push, runtime, type PushPayload, type PushPermission } from '@shared/platform';

import { isForCurrentChatRoom, pushTargetPath } from '../model/pushTarget';
import { pushOptIn } from '../model/pushOptIn';
import { disablePushDevice, enablePushDevice, syncPushDevice } from '../model/pushRegistration';
import { notificationKeys } from './useNotifications';

export interface UsePushNotificationsOptions {
  // 로그인하고 가입을 마쳐 앱 본 화면을 쓸 수 있는 상태인지. 이때만 기기 토큰을 등록하고 알림 화면으로 옮긴다.
  active: boolean;
  pathname: string;
  navigate(to: string): void;
}

// 기기 푸시를 앱에 잇는다(이슈 #161). app의 PlatformBridge가 한 번 부른다.
// - 이 기기에서 알림을 받기로 했고 권한이 있으면 기기 토큰을 서버에 등록한다. 토큰이 바뀌거나 앱에 돌아오면 다시 맞춘다.
//   권한은 여기서 묻지 않는다. 회원이 안내(PushOptInSheet)나 알림 설정에서 받기를 골랐을 때만 묻는다(이슈 #163).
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
    void syncPushDevice();
  }, [active, navigate]);
}

export interface DevicePushPermission {
  // 아직 읽는 중이면 null
  permission: PushPermission | null;
  // 기기 설정의 이 앱 알림 화면을 연다. 열지 못하면 false.
  openSettings(): Promise<boolean>;
  // 권한을 다시 읽는다(앱에서 권한을 물은 뒤).
  refresh(): void;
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
  const refresh = useCallback(() => {
    if (native) void push.checkPermission().then(setPermission);
  }, [native]);
  return { permission, openSettings, refresh };
}

export interface DevicePushOptIn {
  // 웹은 기기 푸시가 없어 false
  supported: boolean;
  // on 받기로 함, off 나중에·해제함, null 아직 고르지 않음
  value: 'on' | 'off' | null;
  isChanging: boolean;
  // 권한을 거부했으면 false
  enable(): Promise<boolean>;
  // 해제가 다 끝나지 않았으면 false(다음에 앱이 이어서 한다)
  disable(): Promise<boolean>;
  // 안내에서 나중에를 고름. 등록한 적이 없어 서버에 보낼 것이 없다.
  later(): void;
}

// 이 기기에서 푸시 알림을 받을지에 대한 회원의 선택
export function useDevicePushOptIn(): DevicePushOptIn {
  const value = useSyncExternalStore(pushOptIn.subscribe, pushOptIn.get);
  const [isChanging, setIsChanging] = useState(false);
  const run = async (job: () => Promise<boolean>) => {
    setIsChanging(true);
    try {
      return await job();
    } catch {
      return false;
    } finally {
      setIsChanging(false);
    }
  };
  return {
    supported: runtime.isNative(),
    value,
    isChanging,
    enable: () => run(enablePushDevice),
    disable: () => run(disablePushDevice),
    later: () => pushOptIn.set('off'),
  };
}
