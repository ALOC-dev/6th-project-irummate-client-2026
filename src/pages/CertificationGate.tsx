import type { ReactNode } from 'react';

import { getServiceAccess, useSession } from '@features/auth';

import { CertificationNotice } from './CertificationNotice';

interface CertificationGateProps {
  screenId: string;
  name: string;
  /** 탭 화면이 아니면 뒤로 버튼을 둔다. */
  back?: boolean;
  children: ReactNode;
}

// 매칭 화면은 기숙사 인증을 마친 사용자만 쓴다. 그 밖에는 인증 안내를 띄운다(ADR 0004 결정 5).
// 여러 페이지가 함께 쓰고 page가 app을 import할 수 없어, ScreenPlaceholder처럼 pages에 둔다.
export function CertificationGate({ children, ...notice }: CertificationGateProps) {
  const { user } = useSession();
  const access = getServiceAccess(user?.stage, 'matching');

  if (access === 'open') return children;
  return <CertificationNotice {...notice} feature="매칭" access={access} />;
}
