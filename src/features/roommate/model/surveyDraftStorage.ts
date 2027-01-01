// 설문 임시 저장. 12쪽 중간에 앱을 닫거나 화면을 나가도 고른 답이 남게 사용자별로 이 기기(localStorage)에 둔다.
// 첫 제출에만 쓴다. 수정은 서버에 저장된 답이 이미 채워져 있어 금방 끝나고, 임시 저장이 서버 답을 덮거나 저장하지 않은 답이
// "이전 답변"처럼 보이는 일을 막는다. 저장에 성공하거나 설문 동의를 철회하거나 로그아웃·탈퇴하면 지운다(shared/config의 clearUserInputStorage).
// 읽을 수 없는 기록은 없는 것으로 보고, 저장소를 쓸 수 없으면(사생활 보호 모드 등) 임시 저장 없이 진행한다.
import { USER_INPUT_STORAGE_PREFIXES } from '@shared/config/deviceStorage';

import { toPartialSurvey, toSurveyDraft, type SurveyDraft } from './surveyAnswers';

interface Stored {
  survey: unknown;
}

function keyOf(userId: string): string {
  return `${USER_INPUT_STORAGE_PREFIXES.surveyDraft}${userId}`;
}

export const surveyDraftStorage = {
  read(userId: string): SurveyDraft | null {
    if (!userId) return null;
    try {
      const raw = window.localStorage.getItem(keyOf(userId));
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) return null;
      const stored = parsed as Partial<Stored>;
      return toSurveyDraft(stored.survey);
    } catch {
      return null;
    }
  },
  write(userId: string, draft: SurveyDraft): void {
    if (!userId) return;
    try {
      window.localStorage.setItem(keyOf(userId), JSON.stringify({ survey: toPartialSurvey(draft) } satisfies Stored));
    } catch {
      // 저장하지 못하면 임시 저장 없이 진행한다.
    }
  },
  // 자기소개 동의만 철회했을 때 쓴다. 다른 답은 남긴다.
  clearIntroduce(userId: string): void {
    const draft = surveyDraftStorage.read(userId);
    if (draft?.introduce) surveyDraftStorage.write(userId, { ...draft, introduce: '' });
  },
  clear(userId: string): void {
    if (!userId) return;
    try {
      window.localStorage.removeItem(keyOf(userId));
    } catch {
      // 지울 수 없으면 지울 것도 없다.
    }
  },
};
