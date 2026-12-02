// 사용자용 매칭 기간 조회. 백엔드에 요청한 API라 아직 서버에 없다(MSW로 모양을 먼저 정함).
// 필드 이름은 서버 MatchingPeriod(관리자 매칭 설정과 같은 값)를 따른다. 경로·이름이 정해지면 이 파일만 고친다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { toMatchingPeriod, type MatchingPeriod } from '../model/matchingPhase';

// GET /api/matching/period: { surveyStartDate, matchStartDate, matchEndDate } (한국 날짜 'YYYY-MM-DD')
// 기간이 설정되지 않았거나 읽을 수 없으면 null.
export async function getMatchingPeriod(): Promise<MatchingPeriod | null> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/matching/period');
  return toMatchingPeriod(unwrap(response.data));
}
