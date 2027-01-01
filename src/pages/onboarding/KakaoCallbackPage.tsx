import { Navigate } from 'react-router';

import { paths } from '@app/router/paths';
import { useKakaoCallback } from '@features/auth';

import { LOGIN_ERROR_PARAM, loginErrorReason } from './loginError';

// 카카오가 돌려보낸 주소를 처리한다. 다음 화면은 직접 정하지 않고 첫 화면('/')으로 보내
// 가입 단계 판정(EntryRedirect)이 정하게 한다. 모든 이동은 히스토리를 대체해 뒤로가기로 이 화면에 돌아오지 않게 한다.
// 실패하면 로그인 화면에 실패 이유를 주소로 넘겨 토스트로 알린다. 사용자가 스스로 취소했으면 안내 없이 로그인 화면으로 간다.
export default function KakaoCallbackPage() {
  const result = useKakaoCallback();

  if (result.status === 'success') return <Navigate to={paths.entry} replace />;
  // 신규 회원: 가입(만 14세 확인·필수 약관) 화면으로 간다. 아직 로그인 상태가 아니다.
  if (result.status === 'signup') return <Navigate to={paths.signup} replace />;
  if (result.status === 'error' && result.reason === 'cancelled') return <Navigate to={paths.login} replace />;
  if (result.status === 'error') {
    return <Navigate to={{ pathname: paths.login, search: `?${LOGIN_ERROR_PARAM}=${loginErrorReason(result.reason, result.error?.code)}` }} replace />;
  }
  return (
    <div className="grid h-dvh place-items-center" role="status" aria-label="카카오 로그인 확인 중">
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-pill border-[3px] border-primary border-r-transparent motion-reduce:animate-none"
      />
    </div>
  );
}
