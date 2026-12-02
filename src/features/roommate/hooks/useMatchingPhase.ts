import { useQuery } from '@tanstack/react-query';

import { getMatchingPeriod } from '../api/matchingPeriodApi';
import { roommateQueryKeys } from '../api/queryKeys';
import { matchingPhase, type MatchingPeriod, type MatchingPhase } from '../model/matchingPhase';

export interface MatchingPhaseState {
  // null이면 아직 기간을 불러오는 중
  phase: MatchingPhase | null;
  period: MatchingPeriod | null;
  // 기간을 알 수 없어 매칭 중으로 본 경우(아래 참고)
  isFallback: boolean;
}

// 매칭 탭 단계. 기간 API가 실패하거나(서버에 아직 없음) 기간이 없으면(null) 매칭 중으로 본다.
// 그때 기간이 아니거나 설문이 없으면 매칭 목록 요청의 403으로 안내 화면을 띄운다(ADR 0014).
export function useMatchingPhase(now: Date = new Date()): MatchingPhaseState {
  const query = useQuery({ queryKey: roommateQueryKeys.matchingPeriod(), queryFn: getMatchingPeriod, retry: false });
  if (query.isPending) return { phase: null, period: null, isFallback: false };
  const period = query.data ?? null;
  if (period === null) return { phase: 'matching', period: null, isFallback: true };
  return { phase: matchingPhase(period, now), period, isFallback: false };
}
