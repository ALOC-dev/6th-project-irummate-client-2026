// 설문·매칭 일정 조회. 경로와 함수 이름은 서버 MatchingConfigController에 맞춘다(일반 회원·관리자 허용).
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { toMatchingPeriod, type MatchingPeriod } from '../model/matchingPhase';

// GET /api/matching/config: { surveyStartDate, matchStartDate, matchEndDate } (한국 시각 'YYYY-MM-DDTHH:mm')
// 관리자가 일정을 정하지 않았으면 404 MATCH_DATE_NOT_FOUND. 응답을 읽을 수 없으면 null.
export async function getMatchDate(): Promise<MatchingPeriod | null> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/matching/config');
  return toMatchingPeriod(unwrap(response.data));
}
