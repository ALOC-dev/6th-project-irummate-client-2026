// 설문 임시 저장. 12쪽 중간에 앱을 닫거나 화면을 나가도 고른 답이 남게 사용자별로 이 기기(localStorage)에 둔다.
// 첫 제출 중(submit)과 수정 중(edit)을 나눠, 다른 쪽에서 남긴 기록은 쓰지 않는다. 저장에 성공하면 지운다.
// 읽을 수 없는 기록은 없는 것으로 보고, 저장소를 쓸 수 없으면(사생활 보호 모드 등) 임시 저장 없이 진행한다.
import { toPartialSurvey, toSurveyDraft, type SurveyDraft } from './surveyAnswers';

export type SurveyDraftMode = 'submit' | 'edit';

const KEY_PREFIX = 'irummate.surveyDraft.';

interface Stored {
  mode: SurveyDraftMode;
  survey: unknown;
}

function keyOf(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export const surveyDraftStorage = {
  read(userId: string, mode: SurveyDraftMode): SurveyDraft | null {
    if (!userId) return null;
    try {
      const raw = window.localStorage.getItem(keyOf(userId));
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) return null;
      const stored = parsed as Partial<Stored>;
      if (stored.mode !== mode) return null;
      return toSurveyDraft(stored.survey);
    } catch {
      return null;
    }
  },
  write(userId: string, mode: SurveyDraftMode, draft: SurveyDraft): void {
    if (!userId) return;
    try {
      window.localStorage.setItem(keyOf(userId), JSON.stringify({ mode, survey: toPartialSurvey(draft) } satisfies Stored));
    } catch {
      // 저장하지 못하면 임시 저장 없이 진행한다.
    }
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
