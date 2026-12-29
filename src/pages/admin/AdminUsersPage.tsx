import { Outlet } from 'react-router';

import { ScreenPlaceholder } from '../ScreenPlaceholder';

// AD-02. 가입 사용자 목록. 쪽 번호는 ?page=로 둔다.
// 상세는 이 목록 아래 중첩 화면이라 Outlet 자리에 그린다(넓은 화면은 목록 옆 패널, 좁은 화면은 전체 화면).
export default function AdminUsersPage() {
  return (
    <>
      <ScreenPlaceholder screenId="AD-02" name="가입 사용자 목록" />
      <Outlet />
    </>
  );
}
