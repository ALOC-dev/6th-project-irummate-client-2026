import { useEffect, useState } from 'react';

import { LOGIN_RECOVERY_MS } from './loginRecovery';

// active가 LOGIN_RECOVERY_MS 넘게 이어지면 true. active가 꺼지면 바로 false로 돌아간다.
export function useStalled(active: boolean): boolean {
  const [stalled, setStalled] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setStalled(true), LOGIN_RECOVERY_MS);
    return () => {
      window.clearTimeout(timer);
      setStalled(false);
    };
  }, [active]);
  return stalled;
}
