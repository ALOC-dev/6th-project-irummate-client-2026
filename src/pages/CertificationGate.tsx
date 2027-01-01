import type { ReactNode } from 'react';

import { getServiceAccess, useSession, type ServiceAccess } from '@features/auth';
import { useHasConfirmedMate } from '@features/roommate';

import { CertificationNotice } from './CertificationNotice';

interface CertificationGateProps {
  screenId: string;
  name: string;
  /** 탭 화면이 아니면 뒤로 버튼을 둔다. */
  back?: boolean;
  children: ReactNode;
}

// 매칭 화면은 기숙사 인증을 마친 사용자만 쓴다. 그 밖에는 인증 안내를 띄운다(ADR 0004 결정 5).
// 단, 이미 확정한 상대가 있으면 인증이 끝났어도 확정 관계를 볼 수 있게 연다(이슈 #155). 새 추천은 서버와 매칭 탭이 막는다.
// 여러 페이지가 함께 쓰고 page가 app을 import할 수 없어, ScreenPlaceholder처럼 pages에 둔다.
export function CertificationGate({ children, ...notice }: CertificationGateProps) {
  const { user } = useSession();
  const access = getServiceAccess(user?.stage, 'matching');

  if (access === 'open') return children;
  return <UncertifiedGate {...notice} access={access}>{children}</UncertifiedGate>;
}

function UncertifiedGate({ access, children, ...notice }: CertificationGateProps & { access: Exclude<ServiceAccess, 'open'> }) {
  const { isLoading, hasConfirmedMate } = useHasConfirmedMate();
  if (isLoading) return <main aria-busy="true" className="min-h-dvh" />;
  if (hasConfirmedMate) return children;
  return <CertificationNotice {...notice} access={access} />;
}
