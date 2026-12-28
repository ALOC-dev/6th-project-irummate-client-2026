import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import type { BuildTarget } from '@shared/config/env';

import { OnboardingLayout } from '../layouts/OnboardingLayout';
import { ChatSocketProvider } from '../providers/ChatSocketProvider';
import { PlatformBridge } from '../providers/PlatformBridge';
import { RouteErrorBoundary } from '../providers/RouteErrorBoundary';
import { StackLayout } from '../layouts/StackLayout';
import { TabLayout } from '../layouts/TabLayout';
import { EntryRedirect } from './EntryRedirect';
import { AdminGate } from './guards/AdminGate';
import { AuthGate } from './guards/AuthGate';
import { CertifiedGate } from './guards/CertifiedGate';
import { OnboardingGate } from './guards/OnboardingGate';
import { paths, routePatterns } from './paths';

// 사용자 페이지는 라우트 lazy로 불러온다.
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

// 관리자 페이지는 AdminGate가 통과시킨 뒤에만 내려받도록 React.lazy로 그린다.
// 라우트 lazy는 가드가 막기 전에 모듈을 받기 때문이다(docs/adr/0001).
const AdminHomePage = lazy(() => import('@pages/admin/AdminHomePage'));

const publicRoutes: RouteObject[] = [
  {
    element: <OnboardingLayout />,
    children: [
      { path: paths.login, lazy: page(() => import('@pages/onboarding/LoginPage')) },
      { path: paths.kakaoCallback, lazy: page(() => import('@pages/onboarding/KakaoCallbackPage')) },
    ],
  },
];

const adminRoute: RouteObject = {
  element: <AuthGate />,
  children: [{
    element: <AdminGate />,
    children: [{
      path: paths.admin.home,
      element: <Suspense fallback={null}><AdminHomePage /></Suspense>,
    }],
  }],
};

const userRoute: RouteObject = {
  element: <AuthGate />,
  children: [
    {
      element: <OnboardingGate />,
      children: [{
        element: <OnboardingLayout />,
        children: [
          { path: paths.onboarding.terms, lazy: page(() => import('@pages/onboarding/TermsPage')) },
          { path: paths.onboarding.intro, lazy: page(() => import('@pages/onboarding/IntroPage')) },
          { path: paths.onboarding.profile, lazy: page(() => import('@pages/onboarding/ProfileSetupPage')) },
          { path: paths.onboarding.nickname, lazy: page(() => import('@pages/onboarding/NicknamePage')) },
          { path: paths.onboarding.certification, lazy: page(() => import('@pages/onboarding/CertificationPage')) },
        ],
      }],
    },
    {
      element: <CertifiedGate />,
      // 채팅 실시간 연결(uukdo의 ChatSocketProvider)이 로그인한 화면 묶음을 감싼다. 아래 줄은 들여쓰기를 바꾸지 않으려고 한 단계 얕게 둔다.
      children: [{ element: <ChatSocketProvider />, children: [
        {
          element: <TabLayout />,
          children: [
            { path: paths.home, lazy: page(() => import('@pages/home/HomePage')) },
            { path: paths.match, lazy: page(() => import('@pages/match/MatchPage')) },
            { path: paths.mate, lazy: page(() => import('@pages/mate/MatePage')) },
            { path: paths.my, lazy: page(() => import('@pages/my/MyPage')) },
          ],
        },
        {
          element: <StackLayout />,
          children: [
            { path: routePatterns.mateProfile, lazy: page(() => import('@pages/match/MateProfilePage')) },
            { path: routePatterns.matchResult, lazy: page(() => import('@pages/match/MatchResultPage')) },
            { path: paths.notifications, lazy: page(() => import('@pages/home/NotificationListPage')) },
            { path: paths.notices, lazy: page(() => import('@pages/home/NoticeListPage')) },
            { path: paths.chats, lazy: page(() => import('@pages/chat/ChatListPage')) },
            { path: routePatterns.chatRoom, lazy: page(() => import('@pages/chat/ChatRoomPage')) },
            { path: paths.survey, lazy: page(() => import('@pages/my/SurveyEditPage')) },
            { path: routePatterns.policy, lazy: page(() => import('@pages/my/PolicyPage')) },
            { path: paths.notificationSettings, lazy: page(() => import('@pages/my/NotificationSettingsPage')) },
          ],
        },
      ] }],
    },
  ],
};

const fallbackRoute: RouteObject = { path: '*', element: <Navigate to={paths.entry} replace /> };

// 화면을 그리다 생긴 예외·화면 파일을 받지 못한 경우는 가장 가까운 라우트 오류 화면이 잡는다.
// 가장 바깥 라우트마다 두어, 하위 화면 어디서 나든 흰 화면이 되지 않게 한다.
const withErrorBoundary = (route: RouteObject): RouteObject => ({ ...route, errorElement: <RouteErrorBoundary /> });

// 빌드 대상에 따라 등록할 라우트를 고른다. 관리자 웹은 로그인·카카오 콜백·관리자 화면만 둔다.
// 모든 라우트를 PlatformBridge(뒤로가기 버튼·앱 복귀·앱 연결 주소 처리) 아래에 둔다.
// 하위 라우트마다 오류 화면을 두어, 화면 하나가 실패해도 PlatformBridge는 살아 있다(Android 뒤로가기가 계속 동작).
export function createRoutes(target: BuildTarget): RouteObject[] {
  const entryRoute: RouteObject = { path: paths.entry, element: <EntryRedirect target={target} /> };
  const routes =
    target === 'admin-web'
      ? [entryRoute, ...publicRoutes, adminRoute, fallbackRoute]
      : [entryRoute, ...publicRoutes, userRoute, adminRoute, fallbackRoute];
  return [withErrorBoundary({ element: <PlatformBridge />, children: routes.map(withErrorBoundary) })];
}
