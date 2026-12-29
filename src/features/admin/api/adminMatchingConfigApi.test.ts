import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { errorOf, setupAdminApiTest } from '@test/adminApiTest';
import { ok } from '@test/msw/handlers/envelope';
import { setMswMatchingPhase } from '@test/msw/handlers/roommateSurvey';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { getMatchDate, isValidMatchingConfig, setMatchDate, type AdminMatchingConfig } from './adminMatchingConfigApi';

const sent = setupAdminApiTest();

const config: AdminMatchingConfig = {
  surveyStartDate: '2027-02-01T09:00',
  matchStartDate: '2027-02-08T14:30',
  matchEndDate: '2027-02-20T18:00',
};

describe('isValidMatchingConfig', () => {
  it.each<[string, Partial<AdminMatchingConfig>, boolean]>([
    ['설문 시작 < 매칭 시작 < 매칭 종료', {}, true],
    ['설문 시작 = 매칭 시작은 된다', { surveyStartDate: '2027-02-08T14:30' }, true],
    ['매칭 시작 = 매칭 종료는 안 된다', { matchEndDate: '2027-02-08T14:30' }, false],
    ['설문 시작이 매칭 시작보다 늦으면 안 된다', { surveyStartDate: '2027-02-09T00:00' }, false],
    ['초까지 적으면 안 된다', { matchEndDate: '2027-02-20T18:00:00' }, false],
    ['빈 값은 안 된다', { surveyStartDate: '' }, false],
  ])('%s', (_name, change, expected) => {
    expect(isValidMatchingConfig({ ...config, ...change })).toBe(expected);
  });
});

describe('getMatchDate', () => {
  it('설정된 일정을 입력 칸 형식 그대로 읽는다', async () => {
    const period = await getMatchDate();
    expect(sent.lines).toEqual(['GET /api/matching/config']);
    expect(period && isValidMatchingConfig(period)).toBe(true);
  });

  it('아직 정하지 않았으면(404 MATCH_DATE_NOT_FOUND) null', async () => {
    setMswMatchingPhase('unset');
    expect(await getMatchDate()).toBeNull();
  });

  it('형식이 다른 응답은 오류로 알린다', async () => {
    server.use(http.get('*/api/matching/config', () => ok({ surveyStartDate: '2027-02-01' })));
    await expect(getMatchDate()).rejects.toThrow('매칭 일정 응답을 읽을 수 없습니다.');
  });
});

describe('setMatchDate', () => {
  it('세 값을 보내고, 저장한 일정이 조회에 나온다', async () => {
    setMswMatchingPhase('unset');
    await setMatchDate(config);
    expect(sent.bodies).toEqual([config]);
    expect(await getMatchDate()).toEqual(config);
  });

  it('순서 규칙을 어기면 400', async () => {
    const reversed = { ...config, matchEndDate: '2027-02-01T00:00' };
    expect(await errorOf(setMatchDate(reversed))).toMatchObject({ status: 400, code: 'INVALID_INPUT' });
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(setMatchDate(config))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});
