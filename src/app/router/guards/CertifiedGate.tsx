import { Navigate, Outlet } from 'react-router';

import { useSession, type OnboardingStage } from '@features/auth';

import { paths } from '../paths';
import { entryPathFor } from '../stageEntry';

// 앱 본 화면은 certified, pending(인증 심사 중), uncertified(인증 건너뜀·반려·만료) 단계가 연다(ADR 0004).
// 인증이 필요한 기능의 안내는 각 화면이 features/auth의 getServiceAccess를 보고 띄운다.
const OPEN_STAGES: readonly OnboardingStage[] = ['certified', 'pending', 'uncertified'];

export function CertifiedGate() {
  const { user } = useSession();

  if (!user) return <Navigate to={paths.login} replace />;
  if (!OPEN_STAGES.includes(user.stage)) return <Navigate to={entryPathFor(user.stage)} replace />;
  return <Outlet />;
}
