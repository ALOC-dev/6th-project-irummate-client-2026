import { useQuery } from '@tanstack/react-query';

import { isAppError } from '@shared/api';

import { MATCHING_ERROR_CODES } from '../api/matchingApi';
import { getMatchDate } from '../api/matchingPeriodApi';
import { roommateQueryKeys } from '../api/queryKeys';
import { matchingPhase, type MatchingPeriod, type MatchingPhase } from '../model/matchingPhase';

// loading 불러오는 중
// ready 일정이 있음: 지금 한국 시각으로 단계(phase)를 정한다
// unset 일정이 정해지지 않음(404): 다음 매칭이 계획되지 않은 것이라 매칭 기간이 아닌 것으로 보고 매칭·설문을 막는다
// error 그 밖의 실패(연결 끊김·서버 오류·읽을 수 없는 응답): 기간을 모르는 채로 기능을 열지 않고 다시 시도를 안내한다
export type MatchingPhaseState =
  | { status: 'loading' }
  | { status: 'ready'; phase: MatchingPhase; period: MatchingPeriod }
  | { status: 'unset' }
  | { status: 'error'; network: boolean; retry(): void };

function isUnset(error: unknown): boolean {
  return isAppError(error) && error.code === MATCHING_ERROR_CODES.matchDateNotFound;
}

// 매칭 탭 단계(ADR 0014). 일정 조회(GET /api/matching/config) 결과와 지금 한국 시각(분)으로 정한다.
export function useMatchingPhase(now: Date = new Date()): MatchingPhaseState {
  const query = useQuery({ queryKey: roommateQueryKeys.matchingPeriod(), queryFn: getMatchDate, retry: false });
  if (query.isPending) return { status: 'loading' };
  if (query.isError && isUnset(query.error)) return { status: 'unset' };
  if (query.isError || query.data === null) {
    const network = query.isError && isAppError(query.error) && query.error.kind === 'network';
    return { status: 'error', network, retry: () => void query.refetch() };
  }
  return { status: 'ready', phase: matchingPhase(query.data, now), period: query.data };
}
