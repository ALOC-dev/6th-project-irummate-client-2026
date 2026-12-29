import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isAppError, registerAuthHandlers } from '@shared/api';
import {
  MSW_ADMIN_BANNED_USER_ID,
  MSW_ADMIN_USER_COUNT,
  MSW_ADMIN_WITHDRAWN_USER_ID,
} from '@test/msw/fixtures/admin';
import { mswAccessToken, mswUserId } from '@test/msw/fixtures/session';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { ADMIN_BAN_REASON_MAX_LENGTH, ADMIN_USERS_PAGE_SIZE, banUser, getUser, getUsers, unbanUser } from './adminUserApi';

const requests: string[] = [];
const bodies: unknown[] = [];

beforeEach(() => {
  registerAuthHandlers({
    getAccessToken: () => mswAccessToken,
    setAccessToken: () => {},
    clearAccessToken: () => {},
    onAuthExpired: () => {},
    onTokenRefreshed: () => {},
  });
  setSessionScenario({ session: 'admin' });
  requests.length = 0;
  bodies.length = 0;
  server.events.on('request:start', async ({ request }) => {
    const url = new URL(request.url);
    requests.push(`${request.method} ${url.pathname}${url.search}`);
    if (request.method === 'PATCH') bodies.push(await request.clone().json().catch(() => null));
  });
});

afterEach(() => {
  server.events.removeAllListeners('request:start');
});

async function errorOf(promise: Promise<unknown>): Promise<{ status?: number; code?: string } | 'no-error'> {
  try {
    await promise;
  } catch (error) {
    return isAppError(error) ? { status: error.status, code: error.code } : { code: 'not-app-error' };
  }
  return 'no-error';
}

describe('getUsers', () => {
  it('page·size를 쿼리로 보내고 가입일 최신순 목록과 페이지 정보를 읽는다', async () => {
    const first = await getUsers(0);
    expect(requests).toEqual([`GET /api/admin/users?page=0&size=${ADMIN_USERS_PAGE_SIZE}`]);
    expect(first.users).toHaveLength(ADMIN_USERS_PAGE_SIZE);
    expect(first).toMatchObject({ page: 0, size: 20, totalElements: MSW_ADMIN_USER_COUNT, totalPages: 3, hasNext: true });
    expect(first.users[0]?.createdAt.localeCompare(first.users[1]?.createdAt ?? '')).toBeGreaterThan(0);
  });

  it('마지막 쪽은 hasNext가 false', async () => {
    const last = await getUsers(2);
    expect(last.users).toHaveLength(MSW_ADMIN_USER_COUNT - 40);
    expect(last.hasNext).toBe(false);
  });

  it('목록에는 전화번호·학번이 없다', async () => {
    const { users } = await getUsers(0);
    expect(users[0]).not.toHaveProperty('phoneNumber');
    expect(users[0]).not.toHaveProperty('studentId');
  });

  it('size가 100을 넘으면 서버가 400', async () => {
    expect(await errorOf(getUsers(0, 101))).toEqual({ status: 400, code: 'INVALID_INPUT' });
  });

  it.each([['certified'], ['pending'], ['uncertified']] as const)('관리자가 아니면(%s) 403 FORBIDDEN', async (session) => {
    setSessionScenario({ session });
    expect(await errorOf(getUsers(0))).toEqual({ status: 403, code: 'FORBIDDEN' });
  });
});

describe('getUser', () => {
  it('상세는 전화번호·학번·인증 상태·설문 완료를 그대로 읽는다', async () => {
    const user = await getUser('msw-member-09');
    expect(user).toMatchObject({
      userId: 'msw-member-09',
      phoneNumber: '010-0000-0009',
      studentId: '2026000009',
      certificationStatus: 'APPROVED',
      surveyCompleted: false,
      status: 'ACTIVE',
    });
  });

  it('닉네임이 없는 사용자는 null', async () => {
    expect((await getUser('msw-member-10')).nickname).toBeNull();
  });

  it('없는 사용자는 404 USER_NOT_FOUND', async () => {
    expect(await errorOf(getUser('msw-member-99'))).toEqual({ status: 404, code: 'USER_NOT_FOUND' });
  });
});

describe('banUser·unbanUser', () => {
  it('사유만 보내고(정지 기간 없음) 응답의 상태가 BANNED', async () => {
    const user = await banUser('msw-member-09', '욕설 신고 3회');
    expect(bodies).toEqual([{ reason: '욕설 신고 3회' }]);
    expect(user.status).toBe('BANNED');
    expect((await getUser('msw-member-09')).status).toBe('BANNED');
  });

  it.each([
    ['빈 사유', '   '],
    ['500자 초과', 'a'.repeat(ADMIN_BAN_REASON_MAX_LENGTH + 1)],
  ])('%s는 서버가 400', async (_, reason) => {
    expect(await errorOf(banUser('msw-member-09', reason))).toEqual({ status: 400, code: 'INVALID_INPUT' });
  });

  it('자기 자신은 400, 탈퇴한 계정은 403', async () => {
    expect(await errorOf(banUser(mswUserId, '시험'))).toEqual({ status: 400, code: 'BAD_REQUEST' });
    expect(await errorOf(banUser(MSW_ADMIN_WITHDRAWN_USER_ID, '시험'))).toEqual({ status: 403, code: 'FORBIDDEN' });
  });

  it('해제하면 ACTIVE, 정지되지 않은 계정을 해제하면 400', async () => {
    expect((await unbanUser(MSW_ADMIN_BANNED_USER_ID)).status).toBe('ACTIVE');
    expect(await errorOf(unbanUser(MSW_ADMIN_BANNED_USER_ID))).toEqual({ status: 400, code: 'BAD_REQUEST' });
  });
});
