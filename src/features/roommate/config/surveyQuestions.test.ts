import { describe, expect, it } from 'vitest';

import { SURVEY_ANSWER_FIELDS } from '../model/matchCard';
import { answerLabel, SURVEY_FIELD_LABELS, SURVEY_STEPS } from './surveyQuestions';

// 서버 SurveyAnswers 범위(@Min 1, @Max)
const SERVER_MAX = {
  BEDTIME: 5,
  SNORING: 5,
  SLEEP_TALKING: 5,
  ORGANIZING_STYLE: 5,
  SHOWER_FREQUENCY: 4,
  EATING_IN_ROOM: 3,
  TEMPERATURE_PREFERENCE: 3,
  SPEAKER_STYLE: 3,
  CALL_IN_ROOM: 3,
} as const;

describe('SURVEY_STEPS', () => {
  it('쪽 구성: 생활 답변 9쪽 → 흡연 → 자기소개 → 중요 항목', () => {
    expect(SURVEY_STEPS.map((step) => step.kind)).toEqual([
      ...Array<string>(9).fill('answer'),
      'smoking',
      'introduce',
      'important',
    ]);
  });

  it('생활 답변 쪽은 서버 항목 9개를 한 번씩 다룬다', () => {
    const fields = SURVEY_STEPS.flatMap((step) => (step.kind === 'answer' ? [step.field] : []));
    expect([...fields].sort()).toEqual([...SURVEY_ANSWER_FIELDS].sort());
  });

  it('선택지 값은 서버 범위(1 ~ 최댓값)와 같다', () => {
    for (const step of SURVEY_STEPS) {
      if (step.kind !== 'answer') continue;
      const max = SERVER_MAX[step.field];
      expect(step.options.map((option) => option.value)).toEqual(Array.from({ length: max }, (_, i) => i + 1));
    }
  });

  it('흡연은 0(비흡연)·1(흡연), 자기소개 500자, 중요 항목 1~3개', () => {
    expect(SURVEY_STEPS).toContainEqual(
      expect.objectContaining({ kind: 'smoking', options: [{ value: 0, label: '비흡연' }, { value: 1, label: '흡연' }] }),
    );
    expect(SURVEY_STEPS).toContainEqual(expect.objectContaining({ kind: 'introduce', maxLength: 500 }));
    expect(SURVEY_STEPS).toContainEqual(expect.objectContaining({ kind: 'important', min: 1, max: 3 }));
  });

  it('항목 이름이 모두 있다', () => {
    expect(Object.keys(SURVEY_FIELD_LABELS).sort()).toEqual([...SURVEY_ANSWER_FIELDS].sort());
  });
});

describe('answerLabel', () => {
  it.each([
    ['BEDTIME', 1, '10시 이전'],
    ['SHOWER_FREQUENCY', 4, '주 몇 회'],
    ['CALL_IN_ROOM', 3, '나가서'],
    ['SNORING', 6, null],
  ] as const)('%s %d → %s', (field, value, expected) => {
    expect(answerLabel(field, value)).toBe(expected);
  });
});
