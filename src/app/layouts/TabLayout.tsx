import { Outlet, useLocation, useNavigate } from 'react-router';

import { BottomNav, type BottomNavItem } from '@shared/ui';

import { paths, tabRoots, type TabRoot } from '../router/paths';
import { PageTransition } from './PageTransition';
import { TabIcon } from './TabIcon';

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

// 하단 탭 화면 틀. 헤더 버튼(채팅·알림)은 각 탭 화면이 그린다.
export function TabLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = activeTab(pathname);

  return (
    <>
      {/* 하단 탭은 움직이지 않고, 탭 화면만 제자리에서 나타난다. */}
      <PageTransition variant="fade" keepForSwipe>
        <Outlet />
      </PageTransition>
      <BottomNav
        items={TAB_ITEMS}
        activeKey={current}
        onSelect={(tab) => {
          if (tab !== current) void navigate(tab);
        }}
      />
    </>
  );
}
