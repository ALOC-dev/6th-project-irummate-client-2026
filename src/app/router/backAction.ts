import { paths, tabRoots } from './paths';

// Android 뒤로가기 버튼을 누르거나 iOS에서 왼쪽 끝을 밀었을 때 할 일. 앞 화면 기록이 없을 때의 규칙을 한 곳에 둔다.
export type BackAction =
  | { type: 'history-back' }
  | { type: 'navigate'; to: string }
  | { type: 'exit-prompt' };

export interface BackContext {
  pathname: string;
  search: string;
  // 이 앱 안에서 뒤로 갈 기록이 있는지
  canGoBack: boolean;
}

// 여기서 뒤로가기는 앱 종료 확인이다. 홈이나 그 앞 단계(로그인·가입·관리자) 화면에는 돌아갈 화면이 없다.
function isExitScreen(pathname: string): boolean {
  return (
    pathname === paths.home ||
    pathname === paths.entry ||
    pathname === paths.login ||
    pathname === paths.kakaoCallback ||
    pathname.startsWith('/onboarding/') ||
    pathname === paths.admin.home
  );
}

// 관리자 하위 화면(/admin/users 등). 앞 화면 기록이 없으면 관리자 홈으로 간다.
function isAdminSubScreen(pathname: string): boolean {
  return pathname.startsWith(`${paths.admin.home}/`);
}

export function backActionFor({ pathname, search, canGoBack }: BackContext): BackAction {
  // 기록이 있으면 브라우저 뒤로가기. 시트·오버레이(URL 쿼리)도 이것으로 닫힌다.
  if (canGoBack) return { type: 'history-back' };
  // 알림 등으로 시트가 열린 채 앱이 시작된 경우: 시트만 닫는다.
  if (search && (tabRoots as readonly string[]).includes(pathname)) return { type: 'navigate', to: pathname };
  if (isExitScreen(pathname)) return { type: 'exit-prompt' };
  // 관리자 하위 화면: 관리자 홈으로(관리자는 사용자 홈에 들어갈 수 없다)
  if (isAdminSubScreen(pathname)) return { type: 'navigate', to: paths.admin.home };
  // 다른 탭 루트, 딥링크로 바로 연 하위 화면: 홈으로
  return { type: 'navigate', to: paths.home };
}

// 데이터 라우터는 기록마다 idx를 남긴다. 0이면 이 앱에서 처음 연 화면이라 뒤로 갈 곳이 없다.
export function historyIndex(): number {
  const state: unknown = window.history.state;
  if (typeof state !== 'object' || state === null || !('idx' in state)) return 0;
  return typeof state.idx === 'number' ? state.idx : 0;
}

export function canGoBack(): boolean {
  return historyIndex() > 0;
}
