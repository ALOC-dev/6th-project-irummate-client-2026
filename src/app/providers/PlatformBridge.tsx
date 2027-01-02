import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router';

import { useRevalidateSession, useSession } from '@features/auth';
import { PushOptInSheet, usePushNotifications } from '@features/notification';
import { env } from '@shared/config/env';
import { appLifecycle, backButton, deepLink, externalBrowser } from '@shared/platform';
import { Toast } from '@shared/ui';

import { PageKeeper } from '../layouts/PageKeeper';
import { backActionFor, canGoBack } from '../router/backAction';
import { deepLinkPath, hostOf } from '../router/deepLinkPath';
import { paths } from '../router/paths';

// 뒤로가기를 한 번 더 눌러 앱을 끄는 시간(ms). 안내 문구도 이 시간만큼 보인다.
const EXIT_WINDOW_MS = 2000;

function isKakaoCallback(path: string): boolean {
  return path === paths.kakaoCallback || path.startsWith(`${paths.kakaoCallback}?`);
}

// 기기 동작(뒤로가기 버튼·앱 복귀·앱 연결 주소)을 라우터·세션·쿼리에 잇는 루트 라우트 화면.
// 기기 쪽 차이는 shared/platform 어댑터가 숨기고, 여기서는 앱이 할 일만 정한다.
export function PlatformBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const queryClient = useQueryClient();
  const revalidateSession = useRevalidateSession();
  const [exitToastOpen, setExitToastOpen] = useState(false);
  const lastExitPressRef = useRef(0);
  const { user } = useSession();

  // 기기 푸시: 가입을 마쳐 앱 본 화면을 쓸 수 있을 때만 받을지 안내하고 기기를 등록하고, 누른 알림의 화면으로 옮긴다.
  const stage = user?.stage;
  const goTo = useCallback((to: string) => void navigate(to), [navigate]);
  const inApp = stage === 'certified' || stage === 'pending' || stage === 'uncertified';
  usePushNotifications({
    active: inApp,
    pathname: location.pathname,
    navigate: goTo,
  });

  // 카카오 콜백 화면으로 보낸 뒤 그 화면을 떠날 때까지 true. 화면이 바뀌기 전에 연달아 온 콜백도 막도록 바로 표시한다.
  const handlingKakaoCallbackRef = useRef(false);
  const onKakaoCallback = location.pathname === paths.kakaoCallback;
  useEffect(() => {
    if (!onKakaoCallback) handlingKakaoCallbackRef.current = false;
  }, [onKakaoCallback]);

  // 구독은 한 번만 하고, 처리할 때는 가장 최근 값을 읽는다.
  const latest = useRef({ location, navigate, queryClient, revalidateSession });
  useEffect(() => {
    latest.current = { location, navigate, queryClient, revalidateSession };
  });

  useEffect(() => {
    const unsubscribeBack = backButton.subscribe(() => {
      const { location: current, navigate: go } = latest.current;
      const action = backActionFor({ pathname: current.pathname, search: current.search, canGoBack: canGoBack() });
      if (action.type === 'history-back') {
        void go(-1);
        return;
      }
      if (action.type === 'navigate') {
        void go(action.to, { replace: true });
        return;
      }
      const now = Date.now();
      if (now - lastExitPressRef.current < EXIT_WINDOW_MS) {
        void backButton.exitApp();
        return;
      }
      lastExitPressRef.current = now;
      setExitToastOpen(true);
    });

    // 로그인된 상태일 때만 세션을 다시 확인하고, 유효하면 열린 화면의 데이터를 다시 받는다.
    // 확인이 실패해도(연결 끊김 등) 지금 화면과 데이터는 그대로 둔다.
    const unsubscribeResume = appLifecycle.onResume(() => {
      const { revalidateSession: revalidate, queryClient: client } = latest.current;
      void revalidate().then((valid) => {
        if (valid) void client.invalidateQueries();
      });
    });

    const unsubscribeDeepLink = deepLink.onOpen((url) => {
      // 카카오 redirect URI와 같은 도메인의 주소만 받는다.
      const path = deepLinkPath(url, hostOf(env.kakaoRedirectUri));
      if (!path) return;
      const { navigate: go } = latest.current;
      if (isKakaoCallback(path)) {
        // 콜백 화면이 앞의 콜백을 처리하는 동안 다시 온 콜백은 무시한다.
        // 바꿔 끼우면 처리 중이던 로그인을 버리고, 이미 쓴 state로 다시 대조해 실패 안내를 띄운다.
        if (handlingKakaoCallbackRef.current) return;
        handlingKakaoCallbackRef.current = true;
        // 카카오 로그인을 띄운 앱 안 브라우저를 닫고(iOS), 콜백 화면이 로그인을 마친다.
        // 로그인 화면 대신 콜백이 들어서도록 바꿔 끼워, 뒤로가기로 로그인 화면에 돌아오지 않게 한다.
        void externalBrowser.close();
        void go(path, { replace: true });
        return;
      }
      void go(path);
    });

    return () => {
      unsubscribeBack();
      unsubscribeResume();
      unsubscribeDeepLink();
    };
  }, []);

  return (
    <>
      <PageKeeper locationKey={location.key} pathname={location.pathname} navigationType={navigationType}>
        <Outlet />
      </PageKeeper>
      <PushOptInSheet active={inApp && location.pathname === paths.home} onOpenTransferNotice={() => goTo(`${paths.policy('privacy')}#device-push`)} />
      <Toast open={exitToastOpen} duration={EXIT_WINDOW_MS} onDismiss={() => setExitToastOpen(false)}>
        한 번 더 누르면 앱이 종료돼요
      </Toast>
    </>
  );
}
