import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

interface OverlayState {
  queryOverlay?: boolean;
}

// 시트·오버레이를 URL 쿼리(?name=값)로 연다. 이 화면에서 연 것은 기록 뒤로가기로 닫아
// Android 뒤로가기 버튼과 같은 동작이 되게 한다. 주소로 바로 열린 경우(기록 없음)는 쿼리만 지운다.
export function useQueryOverlay(name: string) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const value = searchParams.get(name);
  const pushed = Boolean((location.state as OverlayState | null)?.queryOverlay);

  const open = useCallback(
    (next: string) => {
      const params = new URLSearchParams(location.search);
      params.set(name, next);
      void navigate({ pathname: location.pathname, search: `?${params.toString()}` }, { state: { queryOverlay: true } });
    },
    [location.pathname, location.search, name, navigate],
  );

  const close = useCallback(() => {
    if (pushed) {
      void navigate(-1);
      return;
    }
    const params = new URLSearchParams(location.search);
    params.delete(name);
    const search = params.toString();
    void navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [location.pathname, location.search, name, navigate, pushed]);

  return { value, open, close };
}
