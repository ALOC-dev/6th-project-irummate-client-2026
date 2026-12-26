import { useEffect, useState } from 'react';

import { appLifecycle } from '@shared/platform';

import { kstNowMinute, kstToday } from '../model/kstDate';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// 자정 바로 그 순간보다 조금 뒤에 확인해 타이머가 살짝 일찍 울려도 날짜가 바뀐 뒤에 읽는다.
const MIDNIGHT_MARGIN_MS = 1000;

// 다음 한국 자정까지 남은 시간
export function msUntilNextKstMidnight(now: Date): number {
  const kst = now.getTime() + KST_OFFSET_MS;
  return (Math.floor(kst / DAY_MS) + 1) * DAY_MS - kst + MIDNIGHT_MARGIN_MS;
}

// 매칭 화면이 쓰는 "지금". 앱을 켜 둔 채 한국 자정을 넘기면(타이머) 새 값으로 바꿔 화면을 다시 그리게 하고,
// 앱으로 돌아오면(앱 복귀) 분이 바뀌었을 때 새 값으로 바꾼다. 매칭 기간 경계가 09:00·18:00 같은 시각이라
// 백그라운드에 둔 사이 경계를 넘겼어도 돌아오면 지금 단계로 읽는다.
// iOS는 앱을 오래 살려 두는 경우가 많아, 추천 목록이 같으면 화면이 다시 그려지지 않아 이전 시각에 머무르던 문제를 막는다.
// 앱을 켜 둔 채 자정이 아닌 경계 시각을 넘기는 경우는 아직 다시 그리지 않는다(#98에서 따로 정함).
export function useKstNow(): Date {
  const [now, setNow] = useState(() => new Date());
  const today = kstToday(now);

  useEffect(() => {
    const refresh = () => {
      const next = new Date();
      setNow((previous) => (kstNowMinute(previous) === kstNowMinute(next) ? previous : next));
    };
    // 백그라운드에서는 타이머가 늦게 울릴 수 있어 앱 복귀 때도 확인한다. 날짜가 바뀌면 다음 자정 타이머를 다시 건다.
    const timer = window.setTimeout(refresh, msUntilNextKstMidnight(new Date()));
    const unsubscribe = appLifecycle.onResume(refresh);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [today]);

  return now;
}
