import { beforeEach, describe, expect, it } from 'vitest';

import { isAppError, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { setMswMatchingBlock } from '@test/msw/handlers/roommate';
import { getMswSurvey, setMswHasSurvey, setMswMatchingPhase, setMswUserMatched } from '@test/msw/handlers/roommateSurvey';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { toSurveyRequest, type SurveyDraft } from '../model/surveyAnswers';
import { getMatchingStatus, MATCHING_ERROR_CODES } from './matchingApi';
import { getMatchDate } from './matchingPeriodApi';
import { getUserPreferences, saveUserPreferences, SURVEY_ERROR_CODES, updateUserPreferences } from './surveyApi';

beforeEach(() => {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'certified' });
});

async function errorCodeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return isAppError(error) ? error.code : 'not-app-error';
  }
  return undefined;
}

const DRAFT: SurveyDraft = {
  answers: {
    BEDTIME: 5,
    SNORING: 1,
    SLEEP_TALKING: 1,
    ORGANIZING_STYLE: 3,
    SHOWER_FREQUENCY: 1,
    EATING_IN_ROOM: 3,
    TEMPERATURE_PREFERENCE: 1,
    SPEAKER_STYLE: 1,
    CALL_IN_ROOM: 3,
  },
  smokingStatus: 1,
  introduce: '새벽형이에요',
  visibleProfileFields: ['BEDTIME'],
};

function body() {
  const request = toSurveyRequest(DRAFT);
  if (!request) throw new Error('초안이 덜 채워졌습니다.');
  return request;
}

describe('getUserPreferences', () => {
  it('내 설문을 초안과 마지막 수정 시각으로 읽는다', async () => {
    const survey = await getUserPreferences();
    expect(survey.draft.answers.BEDTIME).toBe(3);
    expect(survey.draft.visibleProfileFields).toEqual(['BEDTIME', 'SNORING']);
    expect(survey.updatedAt).toBe('2026-11-29T21:30:00');
  });

  it('아직 내지 않았으면 403 설문 필요', async () => {
    setMswHasSurvey(false);
    expect(await errorCodeOf(getUserPreferences())).toBe(SURVEY_ERROR_CODES.surveyRequired);
  });

  it('기본 정보 입력 전이면 403', async () => {
    setSessionScenario({ session: 'onboarding', stage: 'profile' });
    expect(await errorCodeOf(getUserPreferences())).toBe(SURVEY_ERROR_CODES.detailsRequired);
  });
});

describe('saveUserPreferences', () => {
  it('설문 기간에 첫 설문을 내면 매칭 목록이 열린다', async () => {
    setMswHasSurvey(false);
    expect(await errorCodeOf(getMatchingStatus())).toBe(MATCHING_ERROR_CODES.surveyRequired);
    await saveUserPreferences(body());
    expect(getMswSurvey()?.answers.bedtime).toBe(5);
    await expect(getMatchingStatus()).resolves.toHaveLength(9);
  });

  it('매칭 중에도 첫 설문을 낼 수 있고, 두 번째는 409', async () => {
    setMswHasSurvey(false);
    await saveUserPreferences(body());
    expect(await errorCodeOf(saveUserPreferences(body()))).toBe(SURVEY_ERROR_CODES.alreadySubmitted);
  });

  it.each(['beforeSurvey', 'ended'] as const)('%s이면 403 설문 기간 아님', async (phase) => {
    setMswHasSurvey(false);
    setMswMatchingPhase(phase);
    expect(await errorCodeOf(saveUserPreferences(body()))).toBe(SURVEY_ERROR_CODES.surveyNotOpen);
  });
});

describe('updateUserPreferences', () => {
  it('매칭 시작 전에는 고칠 수 있고 고친 설문을 돌려준다', async () => {
    setMswMatchingPhase('survey');
    const updated = await updateUserPreferences(body());
    expect(updated.draft.smokingStatus).toBe(1);
    expect(updated.draft.introduce).toBe('새벽형이에요');
  });

  it('매칭이 시작되면 403(서버는 FORBIDDEN 코드)', async () => {
    expect(await errorCodeOf(updateUserPreferences(body()))).toBe(SURVEY_ERROR_CODES.notEditable);
  });

  it('룸메이트 확정 뒤에는 409', async () => {
    setMswMatchingPhase('survey');
    setMswUserMatched(true);
    expect(await errorCodeOf(updateUserPreferences(body()))).toBe(SURVEY_ERROR_CODES.alreadyConfirmed);
  });
});

describe('getMatchDate', () => {
  it('설문·매칭 일정 날짜 셋을 읽는다', async () => {
    const period = await getMatchDate();
    expect(period).not.toBeNull();
    expect(period!.surveyStartDate < period!.matchStartDate).toBe(true);
    expect(period!.matchStartDate < period!.matchEndDate).toBe(true);
  });

  it('일정이 정해지지 않았으면 404', async () => {
    setMswMatchingPhase('unset');
    expect(await errorCodeOf(getMatchDate())).toBe(MATCHING_ERROR_CODES.matchDateNotFound);
  });

  it('일정이 없으면 매칭 목록도 404', async () => {
    setMswMatchingPhase('unset');
    expect(await errorCodeOf(getMatchingStatus())).toBe(MATCHING_ERROR_CODES.matchDateNotFound);
  });

  it('매칭 시작 전이면 목록은 403 매칭 기간 아님', async () => {
    setMswMatchingPhase('survey');
    setMswMatchingBlock(null);
    expect(await errorCodeOf(getMatchingStatus())).toBe(MATCHING_ERROR_CODES.matchNotOpen);
  });
});
