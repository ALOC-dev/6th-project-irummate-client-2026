// 생활 패턴 설문 API. 경로와 함수 이름은 서버 SurveyController에 맞춘다.
// 응답 타입이 OpenAPI에 없어(GlobalApiResponse<?>) 서버 DTO를 보고 직접 읽는다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { toSurveyDraft, type SurveyDraft, type UserPreferencesRequest } from '../model/surveyAnswers';

export const SURVEY_ERROR_CODES = {
  // 403
  surveyNotOpen: 'SURVEY_NOT_OPEN',
  surveyRequired: 'SURVEY_REQUIRED',
  // 설문 수집·이용 동의가 없음(조회도 막힌다)
  consentRequired: 'CONSENT_REQUIRED',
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
}

function toMySurvey(raw: unknown): MySurvey {
  return { draft: toSurveyDraft(raw) };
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

export type SurveyDeleteTarget = 'ALL' | 'INTRODUCTION';

// DELETE /api/surveys/me?target=: 설문 전체(ALL) 또는 자기소개만(INTRODUCTION) 삭제. 동의는 그대로 두고, 수정 기간이 끝나도 된다. 성공 204.
export async function deleteUserPreferences(target: SurveyDeleteTarget): Promise<void> {
  await apiClient.delete('/api/surveys/me', { params: { target } });
}

// PATCH /api/surveys/me: 설문 수정. 매칭 시작일 전까지만 된다(403), 룸메이트 확정 뒤에는 409.
export async function updateUserPreferences(body: UserPreferencesRequest): Promise<MySurvey> {
  const response = await apiClient.patch<ApiEnvelope<unknown>>('/api/surveys/me', body);
  return toMySurvey(unwrap(response.data));
}
