import { useState } from 'react';

import type { BlockTarget } from '@features/block';

import { useQueryOverlay } from './useQueryOverlay';

// 차단 확인 시트를 ?block=1로 연다(뒤로가기로 닫힘). 대상은 주소에 싣지 않으므로, 주소로 바로 열면 뜨지 않는다.
export function useBlockOverlay() {
  const overlay = useQueryOverlay('block');
  const [target, setTarget] = useState<BlockTarget | null>(null);
  return {
    openBlock(next: BlockTarget) {
      setTarget(next);
      overlay.open('1');
    },
    sheetProps: { open: overlay.value === '1' && target !== null, target, onClose: overlay.close },
  };
}
