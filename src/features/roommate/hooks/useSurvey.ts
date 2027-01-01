import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isAppError } from '@shared/api';

import { roommateQueryKeys } from '../api/queryKeys';
import {
  deleteUserPreferences,
  getUserPreferences,
  saveUserPreferences,
  SURVEY_ERROR_CODES,
  type SurveyDeleteTarget,
  updateUserPreferences,
  type MySurvey,
} from '../api/surveyApi';
import { toSurveyRequest, type SurveyDraft } from '../model/surveyAnswers';

// 내 설문. 아직 내지 않았거나(403 SURVEY_REQUIRED) 설문 동의 전이면(403 CONSENT_REQUIRED) 오류가 아니라 null이다.
// 동의는 설문 화면이 먼저 받고, 받은 뒤 이 값을 비워 다시 읽는다.
// 매칭 탭은 이 값으로 "설문 시작"과 "설문 수정" 버튼을 고른다.
async function getMySurvey(): Promise<MySurvey | null> {
  try {
    return await getUserPreferences();
  } catch (error) {
    if (isAppError(error) && (error.code === SURVEY_ERROR_CODES.surveyRequired || error.code === SURVEY_ERROR_CODES.consentRequired)) {
      return null;
    }
    throw error;
  }
}

export function useMySurvey(enabled = true) {
  return useQuery({ queryKey: roommateQueryKeys.mySurvey(), queryFn: getMySurvey, enabled });
}

export interface SaveSurveyInput {
  draft: SurveyDraft;
  // 이미 낸 설문을 고치는지(내 설문이 있으면 true)
  isEdit: boolean;
}

// 설문 제출·수정. 덜 채운 초안은 보내지 않는다(페이지가 쪽마다 막지만 한 번 더 막는다).
// 성공하면 내 설문과 추천 목록을 다시 받는다(v1.6 "추천이 업데이트돼요").
export function useSaveSurvey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, isEdit }: SaveSurveyInput) => {
      const body = toSurveyRequest(draft);
      if (!body) throw new Error('설문을 다 채우지 않았습니다.');
      if (isEdit) await updateUserPreferences(body);
      else await saveUserPreferences(body);
    },
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: roommateQueryKeys.mySurvey() }),
        client.invalidateQueries({ queryKey: roommateQueryKeys.recommendations() }),
      ]),
  });
}

// 설문 전체 또는 자기소개만 삭제. 전체를 지우면 추천과 확정 전 매칭이 끝나므로 추천 목록도 다시 받는다.
export function useDeleteSurvey() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (target: SurveyDeleteTarget) => deleteUserPreferences(target),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: roommateQueryKeys.mySurvey() }),
        client.invalidateQueries({ queryKey: roommateQueryKeys.recommendations() }),
      ]),
  });
}
