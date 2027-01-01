import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isAppError, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { setMswFeatureConsent } from '@test/msw/handlers/featureConsents';
import { getMswCardStatus, MSW_MATE_IDS, setMswMatchingBlock } from '@test/msw/handlers/roommate';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { MATE_NAME_PLACEHOLDER } from '../config/matching';
import {
  getConfirmedContact,
  getMatchingStatus,
  match,
  MATCHING_ERROR_CODES,
  sendConfirm,
  sendHeartOrRejectToReceiver,
} from './matchingApi';

const requests: string[] = [];

beforeEach(() => {
  // 로그인된 상태 흉내: 통신 계층이 MSW 접근 토큰을 붙이게 한다(auth feature 없이).
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'certified' });
  requests.length = 0;
  server.events.on('request:start', ({ request }) => {
    requests.push(`${request.method} ${new URL(request.url).pathname}`);
  });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

async function errorCodeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    return isAppError(error) ? error.code : 'not-app-error';
  }
  return undefined;
}

describe('getMatchingStatus', () => {
  it('카드 9장(상태 9가지)을 읽고 이름은 대체 문구로 바꾼다', async () => {
    const cards = await getMatchingStatus();
    expect(cards.map((card) => card.userId)).toEqual(MSW_MATE_IDS);
    expect(new Set(cards.map((card) => card.matchStatus)).size).toBe(9);
    expect(cards.every((card) => card.displayName === MATE_NAME_PLACEHOLDER)).toBe(true);
  });

  it.each([
    ['notOpen', MATCHING_ERROR_CODES.matchNotOpen],
    ['surveyRequired', MATCHING_ERROR_CODES.surveyRequired],
  ] as const)('막힘 %s → 403 %s', async (block, code) => {
    setMswMatchingBlock(block);
    expect(await errorCodeOf(getMatchingStatus())).toBe(code);
  });

  it('인증 심사 중이면 403 인증 필요', async () => {
    setSessionScenario({ session: 'pending' });
    expect(await errorCodeOf(getMatchingStatus())).toBe(MATCHING_ERROR_CODES.certificationRequired);
  });
});

describe('match', () => {
  it('오늘의 추천은 하루 한 번(두 번째는 409)', async () => {
    await match();
    expect(await errorCodeOf(match())).toBe(MATCHING_ERROR_CODES.alreadyRecommendedToday);
    expect(requests).toEqual(['POST /api/matching/match', 'POST /api/matching/match']);
  });
});

describe('sendHeartOrRejectToReceiver', () => {
  it('좋아요: 추천만 된 상대는 내가 좋아함, 나를 좋아한 상대는 매칭 성사', async () => {
    await sendHeartOrRejectToReceiver('mate-today-1', 'HEART');
    await sendHeartOrRejectToReceiver('mate-today-2', 'HEART');
    expect(getMswCardStatus('mate-today-1')).toBe('HEART_SENT');
    expect(getMswCardStatus('mate-today-2')).toBe('HEART_MATCHED');
  });

  it('매칭 제외는 REJECT를 보낸다', async () => {
    await sendHeartOrRejectToReceiver('mate-today-1', 'REJECT');
    expect(getMswCardStatus('mate-today-1')).toBe('REJECTED_BY_ME');
  });

  it('매칭 성사 뒤 거절하기도 REJECT를 보낸다', async () => {
    await sendHeartOrRejectToReceiver('mate-prev-1', 'REJECT');
    expect(getMswCardStatus('mate-prev-1')).toBe('REJECTED_BY_ME');
  });

  it('한쪽만 확정했어도 최종 확정 전이면 거절할 수 있다', async () => {
    await sendConfirm('mate-prev-1');
    expect(getMswCardStatus('mate-prev-1')).toBe('CONFIRM_PENDING');
    await sendHeartOrRejectToReceiver('mate-prev-1', 'REJECT');
    expect(getMswCardStatus('mate-prev-1')).toBe('REJECTED_BY_ME');
  });

  it('보낼 수 없는 상태면 409', async () => {
    expect(await errorCodeOf(sendHeartOrRejectToReceiver('mate-today-3', 'HEART'))).toBe(MATCHING_ERROR_CODES.notHeartable);
    expect(await errorCodeOf(sendHeartOrRejectToReceiver('mate-today-3', 'REJECT'))).toBe(MATCHING_ERROR_CODES.notRejectable);
  });
});

describe('sendConfirm · getConfirmedContact', () => {
  it('매칭 성사 → 확정 대기 → 둘 다 확정 뒤 연락처를 읽는다', async () => {
    expect(await errorCodeOf(getConfirmedContact('mate-prev-1'))).toBe('FORBIDDEN');
    await sendConfirm('mate-prev-1');
    expect(getMswCardStatus('mate-prev-1')).toBe('CONFIRM_PENDING');
    await sendConfirm('mate-prev-1');
    // 둘 다 확정해도 내가 제공에 동의하기 전에는 막힌다.
    expect(await errorCodeOf(getConfirmedContact('mate-prev-1'))).toBe('CONTACT_UNAVAILABLE');
    setMswFeatureConsent('CONTACT_PROVISION', 'AGREED');
    await expect(getConfirmedContact('mate-prev-1')).resolves.toEqual({
      partnerName: '가짜상대',
      partnerPhoneNumber: '010-0000-0000',
    });
  });

  it('확정은 매칭 기간이 아니어도 된다', async () => {
    setMswMatchingBlock('notOpen');
    await expect(sendConfirm('mate-prev-1')).resolves.toBeUndefined();
  });

  it('확정할 수 없는 상태면 409', async () => {
    expect(await errorCodeOf(sendConfirm('mate-today-1'))).toBe(MATCHING_ERROR_CODES.notConfirmable);
  });
});
