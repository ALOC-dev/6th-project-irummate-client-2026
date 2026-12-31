import { useCallback, useEffect, useMemo, useState } from 'react';

import { reportHintSeen, type ReportHintPlace } from '../model/reportHintSeen';

const CLOSE_MS = 240;

type Phase = 'waiting' | 'shown' | 'closing' | 'gone';

/** 신고 방법 힌트. 화면에 실제로 보인 순간 본 것으로 저장하고, 해 보거나 닫을 때까지는 그대로 둔다. */
export function useReportHint(place: ReportHintPlace, userId: string | null) {
  const seenBefore = useMemo(() => userId === null || reportHintSeen.get(place, userId), [place, userId]);
  const [phase, setPhase] = useState<Phase>('waiting');

  useEffect(() => {
    if (phase !== 'closing') return undefined;
    const timer = setTimeout(() => setPhase('gone'), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  const onShown = useCallback(() => {
    if (userId !== null) reportHintSeen.mark(place, userId);
    setPhase((current) => (current === 'waiting' ? 'shown' : current));
  }, [place, userId]);
  const close = useCallback(() => setPhase((current) => (current === 'gone' ? current : 'closing')), []);

  return {
    visible: !seenBefore && phase !== 'gone',
    /** 카드·말풍선이 움직여 보여 줄 때 */
    demo: !seenBefore && phase === 'shown',
    close,
    hintProps: { closing: phase === 'closing', onShown, onClose: close },
  };
}
