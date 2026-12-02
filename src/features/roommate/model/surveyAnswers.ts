// 설문 답(쪽별 입력) ↔ 서버 설문(UserPreferences). 화면은 이 초안(SurveyDraft)만 다룬다.
// 서버 응답의 모르는 값·범위 밖 값은 비워 두어, 사용자가 그 쪽에서 다시 고르게 한다.
import type { components } from '@shared/api/generated/schema';

import { SURVEY_STEPS, type SurveyStep } from '../config/surveyQuestions';
import { SURVEY_ANSWER_FIELDS, type SurveyAnswerField } from './matchCard';

type SurveyAnswers = components['schemas']['SurveyAnswers'];
export type UserPreferencesRequest = components['schemas']['UserPreferencesRequestDto'];

export type SmokingStatus = 0 | 1;

export interface SurveyDraft {
  answers: Partial<Record<SurveyAnswerField, number>>;
  smokingStatus: SmokingStatus | null;
  introduce: string;
  visibleProfileFields: SurveyAnswerField[];
}

export const EMPTY_SURVEY_DRAFT: SurveyDraft = {
  answers: {},
  smokingStatus: null,
  introduce: '',
  visibleProfileFields: [],
};

// 서버 SurveyAnswers의 키(camelCase)
const ANSWER_KEYS: Record<SurveyAnswerField, keyof SurveyAnswers> = {
  BEDTIME: 'bedtime',
  SNORING: 'snoring',
  SLEEP_TALKING: 'sleepTalking',
  ORGANIZING_STYLE: 'organizingStyle',
  TEMPERATURE_PREFERENCE: 'temperaturePreference',
  SHOWER_FREQUENCY: 'showerFrequency',
  SPEAKER_STYLE: 'speakerStyle',
  CALL_IN_ROOM: 'callInRoom',
  EATING_IN_ROOM: 'eatingInRoom',
};

function answerStep(field: SurveyAnswerField) {
  return SURVEY_STEPS.find((step) => step.kind === 'answer' && step.field === field);
}

function isValidAnswer(field: SurveyAnswerField, value: unknown): value is number {
  const step = answerStep(field);
  return step?.kind === 'answer' && step.options.some((option) => option.value === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isField(value: unknown): value is SurveyAnswerField {
  return (SURVEY_ANSWER_FIELDS as readonly unknown[]).includes(value);
}

// 서버 설문 응답(UserPreferencesResponseDto) → 초안
export function toSurveyDraft(raw: unknown): SurveyDraft {
  if (!isRecord(raw)) return EMPTY_SURVEY_DRAFT;
  const rawAnswers = isRecord(raw.answers) ? raw.answers : {};
  const answers: SurveyDraft['answers'] = {};
  for (const field of SURVEY_ANSWER_FIELDS) {
    const value = rawAnswers[ANSWER_KEYS[field]];
    if (isValidAnswer(field, value)) answers[field] = value;
  }
  const fields = Array.isArray(raw.visibleProfileFields) ? raw.visibleProfileFields.filter(isField) : [];
  return {
    answers,
    smokingStatus: raw.smokingStatus === 0 || raw.smokingStatus === 1 ? raw.smokingStatus : null,
    introduce: typeof raw.introduce === 'string' ? raw.introduce : '',
    visibleProfileFields: [...new Set(fields)].slice(0, 3),
  };
}

// 초안 → 서버 설문 모양(덜 채운 답은 빠짐). 기기 임시 저장에 쓰고, 읽을 때는 toSurveyDraft로 다시 검사한다.
export function toPartialSurvey(draft: SurveyDraft): Record<string, unknown> {
  const answers: Record<string, number> = {};
  for (const field of SURVEY_ANSWER_FIELDS) {
    const value = draft.answers[field];
    if (value !== undefined) answers[ANSWER_KEYS[field]] = value;
  }
  return {
    smokingStatus: draft.smokingStatus,
    introduce: draft.introduce,
    answers,
    visibleProfileFields: [...draft.visibleProfileFields],
  };
}

// 쪽마다 "다음"을 누를 수 있는지. 자기소개는 1학기처럼 비워 둘 수 없다(서버는 선택 항목).
export function isStepComplete(step: SurveyStep, draft: SurveyDraft): boolean {
  switch (step.kind) {
    case 'answer':
      return isValidAnswer(step.field, draft.answers[step.field]);
    case 'smoking':
      return draft.smokingStatus !== null;
    case 'introduce': {
      const text = draft.introduce.trim();
      return text.length > 0 && text.length <= step.maxLength;
    }
    case 'important': {
      const count = new Set(draft.visibleProfileFields).size;
      return count >= step.min && count <= step.max && count === draft.visibleProfileFields.length;
    }
  }
}

// 아직 다 채우지 않은 첫 쪽 번호(0부터). 모두 채웠으면 -1.
export function firstIncompleteStep(draft: SurveyDraft, steps: readonly SurveyStep[] = SURVEY_STEPS): number {
  return steps.findIndex((step) => !isStepComplete(step, draft));
}

// 중요 항목 켜기·끄기. 이미 최대 개수면 더 켜지 않는다.
export function toggleImportant(draft: SurveyDraft, field: SurveyAnswerField, max = 3): SurveyDraft {
  const selected = draft.visibleProfileFields;
  if (selected.includes(field)) {
    return { ...draft, visibleProfileFields: selected.filter((item) => item !== field) };
  }
  if (selected.length >= max) return draft;
  return { ...draft, visibleProfileFields: [...selected, field] };
}

// 초안 → 서버 요청 본문. 다 채우지 않았으면 null(보내지 않는다).
export function toSurveyRequest(draft: SurveyDraft): UserPreferencesRequest | null {
  if (firstIncompleteStep(draft) !== -1 || draft.smokingStatus === null) return null;
  const answers = {} as SurveyAnswers;
  for (const field of SURVEY_ANSWER_FIELDS) {
    const value = draft.answers[field];
    if (value === undefined) return null;
    answers[ANSWER_KEYS[field]] = value;
  }
  return {
    smokingStatus: draft.smokingStatus,
    introduce: draft.introduce.trim(),
    answers,
    visibleProfileFields: [...draft.visibleProfileFields],
  };
}
