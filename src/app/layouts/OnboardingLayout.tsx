import { Outlet } from 'react-router';

import { PageTransition } from './PageTransition';

// 가입 흐름 틀. 배경·뒤로가기·safe-area는 나중에 더한다.
// 단계가 넘어가면 쌓이는 화면(StackLayout)과 같이 오른쪽에서, 뒤로 가면 왼쪽에서 밀려 들어온다.
export function OnboardingLayout() {
  return (
    <PageTransition variant="slide">
      <Outlet />
    </PageTransition>
  );
}
