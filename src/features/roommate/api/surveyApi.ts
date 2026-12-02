// 생활 패턴 설문 API. 경로와 함수 이름은 서버 SurveyController에 맞춘다.
// 응답 타입이 OpenAPI에 없어(GlobalApiResponse<?>) 서버 DTO를 보고 직접 읽는다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { toSurveyDraft, type SurveyDraft, type UserPreferencesRequest } from '../model/surveyAnswers';

export const SURVEY_ERROR_CODES = {
  // 403
  surveyNotOpen: 'SURVEY_NOT_OPEN',
  surveyRequired: 'SURVEY_REQUIRED',
  detailsRequired: 'USER_DETAILS_REQUIRED',
  // 403 매칭 시작일 이후 수정: 서버가 전용 코드 없이 FORBIDDEN으로 준다.
  notEditable: 'FORBIDDEN',
  // 404 매칭 날짜가 설정되지 않음(수정)
  matchDateNotFound: 'MATCH_DATE_NOT_FOUND',
  // 409
  alreadySubmitted: 'SURVEY_ALREADY_SUBMITTED',
  alreadyConfirmed: 'ALREADY_CONFIRMED',
} as const;

export interface MySurvey {
  draft: SurveyDraft;
  // 마지막 수정 시각(서버 LocalDateTime 문자열). MY 메뉴의 "N일 전 수정"에 쓴다.
  updatedAt: string | null;
}

function toMySurvey(raw: unknown): MySurvey {
  const data = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const updatedAt = data.updatedAt ?? data.createdAt;
  return { draft: toSurveyDraft(raw), updatedAt: typeof updatedAt === 'string' ? updatedAt : null };
}

// POST /api/surveys: 첫 설문 제출. 설문 기간(설문 시작일 ~ 매칭 종료일)에만 된다(403), 두 번째는 409.
export async function saveUserPreferences(body: UserPreferencesRequest): Promise<void> {
  await apiClient.post('/api/surveys', body);
}

// GET /api/surveys/me: 내 설문. 아직 내지 않았으면 403 SURVEY_REQUIRED.
export async function getUserPreferences(): Promise<MySurvey> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/surveys/me');
  return toMySurvey(unwrap(response.data));
}

// PATCH /api/surveys/me: 설문 수정. 매칭 시작일 전까지만 된다(403), 룸메이트 확정 뒤에는 409.
export async function updateUserPreferences(body: UserPreferencesRequest): Promise<MySurvey> {
  const response = await apiClient.patch<ApiEnvelope<unknown>>('/api/surveys/me', body);
  return toMySurvey(unwrap(response.data));
}
