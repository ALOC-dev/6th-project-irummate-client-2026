import { Outlet } from 'react-router';

import { ScreenPlaceholder } from '../ScreenPlaceholder';

// AD-06. 신고 목록. 상태와 쪽 번호는 쿼리로 둔다.
// 상세는 이 목록 아래 중첩 화면이라 Outlet 자리에 그린다(넓은 화면은 목록 옆 패널, 좁은 화면은 전체 화면).
export default function AdminReportsPage() {
  return (
    <>
      <ScreenPlaceholder screenId="AD-06" name="신고 관리" />
      <Outlet />
    </>
  );
}
