import { Outlet } from 'react-router';

import { ScreenPlaceholder } from '../ScreenPlaceholder';

// AD-04. 기숙사 인증 목록. 상태 탭과 쪽 번호는 쿼리로 둔다.
// 상세는 이 목록 아래 중첩 화면이라 Outlet 자리에 그린다(넓은 화면은 목록 옆 패널, 좁은 화면은 전체 화면).
export default function AdminCertificationsPage() {
  return (
    <>
      <ScreenPlaceholder screenId="AD-04" name="기숙사 인증 관리" />
      <Outlet />
    </>
  );
}
