import { useRef } from 'react';
import { Outlet } from 'react-router';

import { EdgeSwipeBack } from './EdgeSwipeBack';
import { PageTransition } from './PageTransition';

// 하단 탭 없는 화면 틀. 뒤로가기 앱바는 나중에 더한다.
// 들어가는 화면은 오른쪽에서, 뒤로 가면 왼쪽에서 밀려 들어온다. iOS 앱에서는 왼쪽 끝을 밀어 뒤로 갈 수 있다.
export function StackLayout() {
  const pageRef = useRef<HTMLDivElement>(null);
  return (
    <>
      <PageTransition variant="slide" keepForSwipe pageRef={pageRef}>
        <Outlet />
      </PageTransition>
      <EdgeSwipeBack pageRef={pageRef} />
    </>
  );
}
