import { useCallback, useRef, useState } from 'react';

import { confirmAge } from '../api/authApi';
import { AGE_CONFIRMATION } from '../model/ageConfirmation';

export interface ConfirmAge {
  // 만 14세 확인을 서버에 보낸다. 실패하면 오류를 던진다. 다음 화면은 세션을 다시 확인해 정한다(페이지가 잇는다).
  confirm(): Promise<void>;
  isConfirming: boolean;
}

// 만 14세 확인 기록이 없는 기존 회원(서버 단계 AGE_CONFIRMATION)이 한 번 확인한다(이슈 #160).
export function useConfirmAge(): ConfirmAge {
  const [isConfirming, setIsConfirming] = useState(false);
  const runningRef = useRef(false);

  const confirm = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setIsConfirming(true);
    try {
      await confirmAge(AGE_CONFIRMATION);
    } finally {
      runningRef.current = false;
      setIsConfirming(false);
    }
  }, []);

  return { confirm, isConfirming };
}
