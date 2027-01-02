import { render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient, registerAuthHandlers } from '@shared/api';
import { mswAccessToken } from '@test/msw/fixtures/session';
import { fail, ok } from '@test/msw/handlers/envelope';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { accountToken, twoAccountServer } from '@test/msw/twoAccounts';

import { useSession } from '../hooks/useSession';
import { AuthProvider } from './AuthContext';
import { authClientBindings } from './clientBindings';
import { sessionCleanupMark } from './sessionCleanupMark';
import { consumeSessionResetNotice } from './sessionResetNotice';
import { tokenStorage } from './tokenStorage';

// 앱 시작 정리와 재발급 사용자 검사(ADR 0030).

function SessionProbe() {
  const session = useSession();
  return (
    <div>
      <p data-testid="status">{session.status}</p>
      <p data-testid="user">{session.user?.id ?? '-'}</p>
      <p data-testid="startError">{session.startError ?? '-'}</p>
    </div>
  );
}

function renderSession() {
  registerAuthHandlers(authClientBindings);
  render(
    <AuthProvider>
      <SessionProbe />
    </AuthProvider>,
  );
}

const text = (id: string) => screen.getByTestId(id).textContent;

// 로그아웃 요청을 기록한다. scope=token이면 붙인 토큰을, 기본 로그아웃이면 'cookie'를 남긴다.
function recordLogouts(respond: () => Response = () => ok(null)) {
  const calls: string[] = [];
  server.use(
    http.post('*/api/auth/logout', ({ request }) => {
      const scoped = new URL(request.url).searchParams.get('scope') === 'token';
      calls.push(scoped ? (request.headers.get('Authorization') ?? 'none') : 'cookie');
      return respond();
    }),
  );
  return calls;
}

afterEach(() => {
  vi.restoreAllMocks();
  sessionCleanupMark.clear();
  tokenStorage.clear();
  consumeSessionResetNotice();
});

describe('앱 시작 정리', () => {
  it('표시가 있으면 쿠키의 세션으로 들어가지 않고 비로그인으로 둔다. 재발급 토큰으로 그 세션만 끊고 표시를 지운다', async () => {
    setSessionScenario({ session: 'certified' });
    sessionCleanupMark.set();
    const logouts = recordLogouts();
    renderSession();

    await waitFor(() => expect(text('status')).toBe('anonymous'));
    expect(tokenStorage.get()).toBeNull();
    await waitFor(() => expect(logouts).toEqual([`Bearer ${mswAccessToken}`]));
    await waitFor(() => expect(sessionCleanupMark.isSet()).toBe(false));
  });

  it('쿠키의 세션이 이미 끊겼으면(재발급 401) 표시만 지우고 비로그인으로 둔다', async () => {
    setSessionScenario({ session: 'anonymous' });
    sessionCleanupMark.set();
    const logouts = recordLogouts();
    renderSession();

    await waitFor(() => expect(text('status')).toBe('anonymous'));
    expect(sessionCleanupMark.isSet()).toBe(false);
    expect(logouts).toEqual([]);
  });

  it('연결이 끊겼으면 평소 시작 실패와 같이 다시 시도를 기다리고, 표시는 남긴다', async () => {
    setSessionScenario({ session: 'certified' });
    sessionCleanupMark.set();
    server.use(http.post('*/api/auth/refresh', () => HttpResponse.error()));
    const logouts = recordLogouts();
    renderSession();

    await waitFor(() => expect(text('startError')).toBe('network'));
    expect(sessionCleanupMark.isSet()).toBe(true);
    expect(logouts).toEqual([]);
  });

  it('세션 끊기가 실패하면 표시를 남겨 다음 실행에서 다시 정리한다', async () => {
    setSessionScenario({ session: 'certified' });
    sessionCleanupMark.set();
    const logouts = recordLogouts(() => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'));
    renderSession();

    await waitFor(() => expect(text('status')).toBe('anonymous'));
    await waitFor(() => expect(logouts).toHaveLength(1));
    expect(sessionCleanupMark.isSet()).toBe(true);
  });

  it('표시가 없으면 평소대로 로그인 상태로 시작한다', async () => {
    setSessionScenario({ session: 'certified' });
    const logouts = recordLogouts();
    renderSession();

    await waitFor(() => expect(text('status')).toBe('authenticated'));
    expect(logouts).toEqual([]);
  });
});

describe('재발급 사용자 검사', () => {
  it('재발급이 다른 사용자의 토큰을 주면 저장하지 않고 원래 요청도 다시 보내지 않는다. 비로그인으로 두고 그 세션을 끊는다', async () => {
    const { state } = twoAccountServer();
    state.alive.add('b');
    state.jar = 'b';
    renderSession();
    await waitFor(() => expect(text('user')).toBe('user-b'));

    // 늦게 온 다른 계정(A)의 응답이 쿠키를 덮었고, 아직 끊지 못한 상태.
    state.alive.add('a');
    state.jar = 'a';
    let probeCalls = 0;
    server.use(
      http.get('*/api/probe', () => {
        probeCalls += 1;
        return fail(401, 'UNAUTHORIZED', '만료');
      }),
    );

    await expect(apiClient.get('/api/probe')).rejects.toBeDefined();

    expect(probeCalls).toBe(1);
    await waitFor(() => expect(text('status')).toBe('anonymous'));
    expect(tokenStorage.get()).not.toBe(accountToken('a'));
    expect(consumeSessionResetNotice()).toBe(true);
    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
  });

  it('같은 사용자의 토큰이면 평소대로 저장하고 원래 요청을 다시 보낸다', async () => {
    const { state } = twoAccountServer();
    state.alive.add('b');
    state.jar = 'b';
    renderSession();
    await waitFor(() => expect(text('user')).toBe('user-b'));

    let probeCalls = 0;
    server.use(
      http.get('*/api/probe', () => {
        probeCalls += 1;
        return probeCalls === 1 ? fail(401, 'UNAUTHORIZED', '만료') : ok('done');
      }),
    );

    await expect(apiClient.get('/api/probe')).resolves.toBeDefined();
    expect(probeCalls).toBe(2);
    expect(text('user')).toBe('user-b');
    expect(state.tokenLogouts).toEqual([]);
  });
});
