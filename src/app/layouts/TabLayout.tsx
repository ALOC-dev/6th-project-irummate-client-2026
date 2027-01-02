import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';

import { BottomNav, type BottomNavItem } from '@shared/ui';

import { paths, tabRoots, type TabRoot } from '../router/paths';
import { preloadTabPages } from '../router/preloadTabPages';
import { PageTransition } from './PageTransition';
import { prefersReducedMotion } from './reducedMotion';
import { TabIcon } from './TabIcon';

const PRELOAD_DELAY_MS = 1200;

const TAB_LABELS: Record<TabRoot, string> = {
  [paths.home]: '홈',
  [paths.match]: '매칭',
  [paths.mate]: '매이트',
  [paths.my]: 'MY',
};

const TAB_ITEMS: readonly BottomNavItem<TabRoot>[] = tabRoots.map((tab) => ({
  key: tab,
  label: TAB_LABELS[tab],
  icon: <TabIcon tab={tab} />,
}));

// 지금 주소가 속한 탭. 탭 화면에서만 그려지므로 맞는 탭이 없으면 홈으로 둔다.
function activeTab(pathname: string): TabRoot {
  return tabRoots.find((tab) => pathname === tab || pathname.startsWith(`${tab}/`)) ?? paths.home;
}

// 이미 열린 탭을 다시 누르면 맨 위로 올린다.
function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

// 하단 탭 화면 틀. 헤더 버튼(채팅·알림)은 각 탭 화면이 그린다.
export function TabLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = activeTab(pathname);

  // 첫 화면을 그린 뒤 나머지 탭 파일을 미리 받는다. 처음 누르는 탭도 바로 열린다.
  useEffect(() => {
    const timer = setTimeout(preloadTabPages, PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {/* 하단 탭은 움직이지 않고, 떠난 탭 화면이 새 탭 위에서 서서히 사라진다. */}
      <PageTransition variant="fade" kept="tab">
        <Outlet />
      </PageTransition>
      <BottomNav
        items={TAB_ITEMS}
        activeKey={current}
        onSelect={(tab) => {
          if (tab !== current) void navigate(tab);
          else scrollToTop();
        }}
      />
    </>
  );
}
