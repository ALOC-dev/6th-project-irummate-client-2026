import { useState } from 'react';

import type { ReportTarget } from '@features/report';

import { useQueryOverlay } from './useQueryOverlay';

// 신고 확인창을 ?report=1로 연다(뒤로가기로 닫힘). 대상은 주소에 싣지 않으므로, 주소로 바로 열면 뜨지 않는다.
export function useReportOverlay() {
  const overlay = useQueryOverlay('report');
  const [target, setTarget] = useState<ReportTarget | null>(null);

  return {
    openReport(next: ReportTarget) {
      setTarget(next);
      overlay.open('1');
    },
    dialogProps: { open: overlay.value === '1' && target !== null, target, onClose: overlay.close },
  };
}
