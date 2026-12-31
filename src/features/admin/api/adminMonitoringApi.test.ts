import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { isAppError, registerAuthHandlers } from '@shared/api';
import { mswMonitoringSummary } from '@test/msw/fixtures/admin';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { getMonitoringSummary, getMonitoringUsers } from './adminMonitoringApi';

beforeEach(() => {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'admin' });
});

describe('getMonitoringSummary', () => {
  it('매칭 5개·채팅 5개 수치와 갱신 시각을 읽는다', async () => {
    expect(await getMonitoringSummary()).toEqual(mswMonitoringSummary);
  });

  it('빠진 수치는 0, 갱신 시각이 없으면 null', async () => {
    server.use(http.get('*/api/admin/monitoring/summary', () => ok({ matching: { heartSent: 3 } })));
    const summary = await getMonitoringSummary();
    expect(summary.matching).toEqual({ heartSent: 3, heartMatched: 0, confirmPending: 0, finalConfirmed: 0, closed: 0 });
    expect(summary.chat.totalRooms).toBe(0);
    expect(summary.updatedAt).toBeNull();
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    await expect(getMonitoringSummary()).rejects.toSatisfy((error) => isAppError(error) && error.status === 403);
  });
});

describe('getMonitoringUsers', () => {
  it('사용자별 수치를 읽는다', async () => {
    const users = await getMonitoringUsers();
    expect(users).toHaveLength(2);
    expect(users[1]).toMatchObject({ userId: 'msw-member-11', heartSentCount: 8, finalConfirmed: true, closedChatRoomCount: 2 });
  });

  it('userId가 없는 항목은 버린다', async () => {
    server.use(http.get('*/api/admin/monitoring/users', () => ok({ users: [{ realName: '이름만' }, { userId: 'u1' }] })));
    expect((await getMonitoringUsers()).map((user) => user.userId)).toEqual(['u1']);
  });
});
