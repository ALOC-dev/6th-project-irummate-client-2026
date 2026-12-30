import { useState } from 'react';

import type { BlockTarget } from '@features/block';
import { reportBlockedUser, type ReportSourceType } from '@features/report';

import { useQueryOverlay } from './useQueryOverlay';

/** 차단한 곳. 차단과 함께 남기는 신고에 그대로 싣는다. */
export interface BlockSource {
  sourceType: ReportSourceType;
  sourceId: string;
}

// 차단 확인 시트를 ?block=1로 연다(뒤로가기로 닫힘). 대상은 주소에 싣지 않으므로, 주소로 바로 열면 뜨지 않는다.
// 차단하면 운영팀이 알 수 있게 차단한 곳으로 신고도 한 건 남긴다(App Store 심사 지침 1.2).
export function useBlockOverlay() {
  const overlay = useQueryOverlay('block');
  const [target, setTarget] = useState<BlockTarget | null>(null);
  const [source, setSource] = useState<BlockSource | null>(null);
  return {
    openBlock(next: BlockTarget, from: BlockSource) {
      setTarget(next);
      setSource(from);
      overlay.open('1');
    },
    sheetProps: {
      open: overlay.value === '1' && target !== null,
      target,
      onClose: overlay.close,
      onReport: (blocked: BlockTarget) =>
        source ? reportBlockedUser({ userId: blocked.userId, ...source, preview: blocked.name ?? '' }) : Promise.resolve(),
    },
  };
}
