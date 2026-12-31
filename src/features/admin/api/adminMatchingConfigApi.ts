// 관리자 설문·매칭 일정 API. 경로·함수 이름은 서버 MatchingConfigController(getMatchDate·setMatchDate)에 맞춘다.
// 조회(GET /api/matching/config)는 일반 회원도 쓰는 API라 roommate에도 같은 요청이 있다.
// 관리자 화면은 입력 칸에 그대로 넣을 글자 값이 필요해서 따로 둔다(roommate는 기간 단계 계산용으로 바꿔 읽는다).
import { apiClient, isAppError, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

type MatchingConfig = components['schemas']['MatchingConfigDto'];

// 한국 시각, 분 단위 'YYYY-MM-DDTHH:mm'(서버 @JsonFormat uuuu-MM-dd'T'HH:mm). 초를 붙이면 서버가 400으로 거절한다.
export const ADMIN_MATCH_DATE_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export const ADMIN_MATCHING_CONFIG_ERROR_CODES = {
  // 관리자가 아직 일정을 정하지 않음
  matchDateNotFound: 'MATCH_DATE_NOT_FOUND',
} as const;

export interface AdminMatchingConfig {
  surveyStartDate: string;
  matchStartDate: string;
  matchEndDate: string;
}

function readDate(value: unknown): string | null {
  return typeof value === 'string' && ADMIN_MATCH_DATE_FORMAT.test(value) ? value : null;
}

// 서버 규칙: 설문 시작 ≤ 매칭 시작 < 매칭 종료. 같은 형식의 글자라 사전순 비교가 시각 비교와 같다.
// 화면에서 저장 전에 미리 알려 주는 용도이고, 최종 검사는 서버가 한다(어기면 400 INVALID_INPUT).
export function isValidMatchingConfig(config: AdminMatchingConfig): boolean {
  const { surveyStartDate, matchStartDate, matchEndDate } = config;
  if (![surveyStartDate, matchStartDate, matchEndDate].every((value) => ADMIN_MATCH_DATE_FORMAT.test(value))) return false;
  return surveyStartDate <= matchStartDate && matchStartDate < matchEndDate;
}

// GET /api/matching/config (operationId: getMatchDate). 일정을 아직 정하지 않았으면(404 MATCH_DATE_NOT_FOUND) null.
export async function getMatchDate(): Promise<AdminMatchingConfig | null> {
  try {
    const response = await apiClient.get<ApiEnvelope<MatchingConfig | null>>('/api/matching/config');
    const data = unwrap(response.data);
    const surveyStartDate = readDate(data?.surveyStartDate);
    const matchStartDate = readDate(data?.matchStartDate);
    const matchEndDate = readDate(data?.matchEndDate);
    if (!surveyStartDate || !matchStartDate || !matchEndDate) throw new Error('매칭 일정 응답을 읽을 수 없습니다.');
    return { surveyStartDate, matchStartDate, matchEndDate };
  } catch (error) {
    if (isAppError(error) && error.code === ADMIN_MATCHING_CONFIG_ERROR_CODES.matchDateNotFound) return null;
    throw error;
  }
}

// PATCH /api/admin/match/config (operationId: setMatchDate). 세 값 모두 필수. 응답 본문은 없다.
export async function setMatchDate(config: AdminMatchingConfig): Promise<void> {
  const body: MatchingConfig = {
    surveyStartDate: config.surveyStartDate,
    matchStartDate: config.matchStartDate,
    matchEndDate: config.matchEndDate,
  };
  await apiClient.patch('/api/admin/match/config', body);
}
