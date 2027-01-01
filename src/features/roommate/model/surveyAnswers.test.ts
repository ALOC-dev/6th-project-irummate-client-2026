import { describe, expect, it } from 'vitest';

import { SURVEY_STEPS, type SurveyStep } from '../config/surveyQuestions';
import {
  EMPTY_SURVEY_DRAFT,
  firstIncompleteStep,
  isStepComplete,
  toggleImportant,
  toSurveyDraft,
  toSurveyRequest,
  type SurveyDraft,
} from './surveyAnswers';

const FULL: SurveyDraft = {
  answers: {
    BEDTIME: 3,
    SNORING: 1,
    SLEEP_TALKING: 1,
    ORGANIZING_STYLE: 2,
    SHOWER_FREQUENCY: 2,
    EATING_IN_ROOM: 2,
    TEMPERATURE_PREFERENCE: 2,
    SPEAKER_STYLE: 1,
    CALL_IN_ROOM: 3,
  },
  smokingStatus: 0,
  introduce: '  조용한 편이에요.  ',
  visibleProfileFields: ['BEDTIME', 'SNORING'],
};

function stepOf(kind: SurveyStep['kind']): SurveyStep {
  const step = SURVEY_STEPS.find((item) => item.kind === kind);
  if (!step) throw new Error(kind);
  return step;
}

describe('toSurveyDraft', () => {
  it('서버 설문을 쪽별 답으로 바꾼다', () => {
    const draft = toSurveyDraft({
      smokingStatus: 1,
      introduce: '안녕하세요',
      answers: { bedtime: 5, snoring: 2, showerFrequency: 4 },
      visibleProfileFields: ['CALL_IN_ROOM'],
    });
    expect(draft).toEqual({
      answers: { BEDTIME: 5, SNORING: 2, SHOWER_FREQUENCY: 4 },
      smokingStatus: 1,
      introduce: '안녕하세요',
      visibleProfileFields: ['CALL_IN_ROOM'],
    });
  });

  it('범위 밖·모르는 값은 비워 두고, 중요 항목은 중복을 빼고 3개까지', () => {
    const draft = toSurveyDraft({
      smokingStatus: 2,
      introduce: 7,
      answers: { bedtime: 6, showerFrequency: 5, snoring: '1' },
      visibleProfileFields: ['BEDTIME', 'BEDTIME', 'NOPE', 'SNORING', 'CALL_IN_ROOM', 'EATING_IN_ROOM'],
    });
    expect(draft).toEqual({
      answers: {},
      smokingStatus: null,
      introduce: '',
      visibleProfileFields: ['BEDTIME', 'SNORING', 'CALL_IN_ROOM'],
    });
  });

  it.each([null, undefined, 'x', 3])('읽을 수 없는 응답(%s)은 빈 초안', (raw) => {
    expect(toSurveyDraft(raw)).toEqual(EMPTY_SURVEY_DRAFT);
  });
});

describe('isStepComplete', () => {
  it.each<[string, SurveyStep, Partial<SurveyDraft>, boolean]>([
    ['생활 답변 고름', SURVEY_STEPS[0]!, { answers: { BEDTIME: 1 } }, true],
    ['생활 답변 안 고름', SURVEY_STEPS[0]!, {}, false],
    ['생활 답변 범위 밖', SURVEY_STEPS[0]!, { answers: { BEDTIME: 9 } }, false],
    ['흡연 고름(비흡연 0)', stepOf('smoking'), { smokingStatus: 0 }, true],
    ['흡연 안 고름', stepOf('smoking'), {}, false],
    ['자기소개 있음', stepOf('introduce'), { introduce: '안녕' }, true],
    ['자기소개 비움(선택)', stepOf('introduce'), { introduce: '   ' }, true],
    ['자기소개 500자', stepOf('introduce'), { introduce: 'a'.repeat(500) }, true],
    ['자기소개 501자', stepOf('introduce'), { introduce: 'a'.repeat(501) }, false],
    ['중요 항목 1개', stepOf('important'), { visibleProfileFields: ['BEDTIME'] }, true],
    ['중요 항목 3개', stepOf('important'), { visibleProfileFields: ['BEDTIME', 'SNORING', 'CALL_IN_ROOM'] }, true],
    ['중요 항목 0개', stepOf('important'), {}, false],
    [
      '중요 항목 4개',
      stepOf('important'),
      { visibleProfileFields: ['BEDTIME', 'SNORING', 'CALL_IN_ROOM', 'EATING_IN_ROOM'] },
      false,
    ],
    ['중요 항목 중복', stepOf('important'), { visibleProfileFields: ['BEDTIME', 'BEDTIME'] }, false],
  ])('%s → %s', (_, step, partial, expected) => {
    expect(isStepComplete(step, { ...EMPTY_SURVEY_DRAFT, ...partial })).toBe(expected);
  });
});

describe('firstIncompleteStep', () => {
  it('빈 초안은 첫 쪽, 다 채우면 -1', () => {
    expect(firstIncompleteStep(EMPTY_SURVEY_DRAFT)).toBe(0);
    expect(firstIncompleteStep(FULL)).toBe(-1);
  });

  it('흡연만 비었으면 흡연 쪽', () => {
    expect(firstIncompleteStep({ ...FULL, smokingStatus: null })).toBe(9);
  });
});

describe('toggleImportant', () => {
  it('켜고 끄며, 3개가 차면 더 켜지 않는다', () => {
    let draft = EMPTY_SURVEY_DRAFT;
    for (const field of ['BEDTIME', 'SNORING', 'CALL_IN_ROOM', 'EATING_IN_ROOM'] as const) {
      draft = toggleImportant(draft, field);
    }
    expect(draft.visibleProfileFields).toEqual(['BEDTIME', 'SNORING', 'CALL_IN_ROOM']);
    expect(toggleImportant(draft, 'SNORING').visibleProfileFields).toEqual(['BEDTIME', 'CALL_IN_ROOM']);
  });
});

describe('toSurveyRequest', () => {
  it('서버 요청 모양으로 바꾸고 자기소개 앞뒤 공백을 지운다', () => {
    expect(toSurveyRequest(FULL)).toEqual({
      smokingStatus: 0,
      introduce: '조용한 편이에요.',
      answers: {
        bedtime: 3,
        snoring: 1,
        sleepTalking: 1,
        organizingStyle: 2,
        showerFrequency: 2,
        eatingInRoom: 2,
        temperaturePreference: 2,
        speakerStyle: 1,
        callInRoom: 3,
      },
      visibleProfileFields: ['BEDTIME', 'SNORING'],
    });
  });

  it('다 채우지 않았으면 보내지 않는다', () => {
    expect(toSurveyRequest({ ...FULL, answers: { ...FULL.answers, CALL_IN_ROOM: undefined } })).toBeNull();
    expect(toSurveyRequest(EMPTY_SURVEY_DRAFT)).toBeNull();
  });
});
