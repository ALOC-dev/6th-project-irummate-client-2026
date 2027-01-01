import { Navigate, Outlet } from 'react-router';

import { useSession } from '@features/auth';
import type { BuildTarget } from '@shared/config/env';

import { paths } from '../paths';
import { entryPathFor } from '../stageEntry';

// 로그인 화면은 비로그인 사용자만 쓴다. 이미 로그인했으면 첫 화면('/')으로 보내 가입 단계 판정(EntryRedirect)이 목적지를 정한다.
// 로그인 전에 가려던 경로도 EntryRedirect가 돌려보낸다. 기록을 대체해 뒤로가기로 로그인 화면에 돌아오지 않는다.
// 첫 화면 판정이 로그인 화면이면(관리자 웹의 일반 계정) 그대로 둔다. 관리자 계정으로 다시 로그인할 수 있어야 한다.
// 확인 중·비로그인·시작 확인 실패에는 로그인 화면을 그대로 그린다(지금과 같음). 가드는 화면을 나누는 용도이고 권한은 서버가 검사한다.
// 빌드 대상은 routes.tsx가 넘긴다(EntryRedirect와 같음).
export function GuestGate({ target }: { target: BuildTarget }) {
  const { status, user } = useSession();

  if (status === 'authenticated' && user && entryPathFor(user.stage, target) !== paths.login) {
    return <Navigate to={paths.entry} replace />;
  }
  return <Outlet />;
}
