// 관리자 API 테스트 공통 준비: 관리자 세션으로 로그인한 것처럼 토큰을 넣고, 보낸 요청(메서드·경로·쿼리·본문)을 모은다.
// 관리자 API 테스트(features/admin/api/*.test.ts)가 쓴다.
import { afterEach, beforeEach } from 'vitest';

import { isAppError, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

export interface SentRequests {
  // 'GET /api/admin/reports?page=0&size=20' 모양
  lines: string[];
  // 본문이 있는 요청(POST·PATCH)의 JSON 본문
  bodies: unknown[];
}

export function setupAdminApiTest(): SentRequests {
  const sent: SentRequests = { lines: [], bodies: [] };
  beforeEach(() => {
    registerAuthHandlers({
      getAccessToken: () => mswAccessToken,
      setAccessToken: () => {},
      clearAccessToken: () => {},
      onAuthExpired: () => {},
      onTokenRefreshed: () => {},
    });
    setSessionScenario({ session: 'admin' });
    sent.lines.length = 0;
    sent.bodies.length = 0;
    server.events.on('request:start', async ({ request }) => {
      const url = new URL(request.url);
      sent.lines.push(`${request.method} ${url.pathname}${url.search}`);
      if (request.method === 'POST' || request.method === 'PATCH') {
        const text = await request.clone().text();
        if (text) sent.bodies.push(JSON.parse(text));
      }
    });
  });
  afterEach(() => {
    server.events.removeAllListeners('request:start');
  });
  return sent;
}

// 실패한 요청의 상태 코드와 서버 오류 코드. 성공하면 'no-error'.
export async function errorOf(promise: Promise<unknown>): Promise<{ status?: number; code?: string } | 'no-error'> {
  try {
    await promise;
  } catch (error) {
    return isAppError(error) ? { status: error.status, code: error.code } : { code: 'not-app-error' };
  }
  return 'no-error';
}
