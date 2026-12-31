import { Outlet } from 'react-router';

import { PageTransition } from './PageTransition';

// 하단 탭 없는 화면 틀. 뒤로가기 앱바는 나중에 더한다.
// 들어가는 화면은 오른쪽에서, 뒤로 가면 왼쪽에서 밀려 들어온다.
export function StackLayout() {
  return (
    <PageTransition variant="slide">
      <Outlet />
    </PageTransition>
  );
}
