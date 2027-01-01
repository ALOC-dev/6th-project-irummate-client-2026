import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { authClientBindings, useAppleLogin, useRevalidateSession, useSession } from '@features/auth';
import { profileQueryKeys, useMyProfile } from '@features/profile';
import { refreshAccessToken, registerAuthHandlers } from '@shared/api';
import { appleSignIn } from '@shared/platform';
import { serverUserBase } from '@test/msw/fixtures/session';
import { fail, ok } from '@test/msw/handlers/envelope';
import { mswUserDetail } from '@test/msw/handlers/profile';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';

import { AppProviders } from './AppProviders';

// 로그아웃 없이 다른 계정으로 로그인하거나 서버가 다른 사용자를 알려 줄 때, 이전 사용자의 데이터가 새 사용자 화면에 한 번도 그려지지 않는지 본다.
// 렌더할 때마다 (현재 사용자, 화면에 그릴 실명)을 기록해, 사용자 B의 렌더에 A의 실명이 섞였는지 검사한다(ADR 0031).

const slow = { timeout: 5000 };
const credential = { identityToken: 'id-token', authorizationCode: 'auth-code' };

type Account = 'A' | 'B';
const ACCOUNTS = {
  A: { id: 'user-a', nickname: '에이', realName: '가나다' },
  B: { id: 'user-b', nickname: '비', realName: '라마바' },
} as const;

// 서버가 지금 누구로 로그인됐다고 답하는지
let current: Account = 'A';
// 사용자별 프로필 응답 방식
let profileMode: Record<Account, 'ok' | 'slow' | 'fail'> = { A: 'ok', B: 'ok' };
const renders: Array<{ userId: string | null; realName: string | null }> = [];

// 실제 앱처럼 로그인 상태일 때만 프로필을 그린다(비로그인이면 AuthGate가 화면을 내림).
function ProfileProbe({ userId }: { userId: string }) {
  const profile = useMyProfile();
  const realName = profile.data?.basicInfo?.realName ?? null;
  renders.push({ userId, realName });
  return <p data-testid="name">{realName ?? '-'}</p>;
}

function Probe() {
  const session = useSession();
  const apple = useAppleLogin();
  const revalidate = useRevalidateSession();
  return (
    <div>
      <p data-testid="user">{session.user?.id ?? '-'}</p>
      {session.user ? <ProfileProbe userId={session.user.id} /> : <p data-testid="name">-</p>}
      <button type="button" onClick={() => void apple.login()}>
        Apple 로그인
      </button>
      <button type="button" onClick={() => void revalidate()}>
        다시 확인
      </button>
    </div>
  );
}

function useAccountHandlers() {
  server.use(
    http.get('*/api/auth/status', () => {
      const { id, nickname } = ACCOUNTS[current];
      return ok({
        authenticated: true,
        user: { ...serverUserBase, id, nickname, detailsCompleted: true, certificationStatus: 'APPROVED' },
      });
    }),
    // 요청을 보낸 시점의 사용자 데이터로 답한다. 늦게 오는 응답도 보낸 시점의 사용자 것이다.
    http.get('*/api/users/me', async () => {
      const account = current;
      const mode = profileMode[account];
      if (mode === 'slow') await delay(400);
      if (mode === 'fail') return fail(500, 'INTERNAL_SERVER_ERROR', '잠시 후 다시 시도해 주세요.');
      const { nickname, realName } = ACCOUNTS[account];
      return ok({ nickname, email: null, profileImageUrl: null, role: 'USER', status: 'ACTIVE', detail: { ...mswUserDetail, realName } });
    }),
  );
}

function renderApp() {
  registerAuthHandlers(authClientBindings);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <AppProviders queryClient={queryClient}>
      <Probe />
    </AppProviders>,
  );
  return { ...view, queryClient, user: userEvent.setup() };
}

const text = (id: string) => screen.getByTestId(id).textContent;
const rendersOf = (account: Account) => renders.filter((entry) => entry.userId === ACCOUNTS[account].id);

async function startAsA() {
  const view = renderApp();
  await waitFor(() => expect(text('name')).toBe(ACCOUNTS.A.realName), slow);
  return view;
}

beforeEach(() => {
  current = 'A';
  profileMode = { A: 'ok', B: 'ok' };
  renders.length = 0;
  setSessionScenario({ session: 'certified' });
  useAccountHandlers();
  vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('로그아웃 없이 다른 계정으로 로그인', () => {
  it('B의 프로필이 늦게 와도 그동안 A의 실명을 그리지 않는다', async () => {
    const { user } = await startAsA();
    current = 'B';
    profileMode.B = 'slow';

    await user.click(screen.getByRole('button', { name: 'Apple 로그인' }));

    await waitFor(() => expect(text('user')).toBe(ACCOUNTS.B.id), slow);
    await waitFor(() => expect(text('name')).toBe(ACCOUNTS.B.realName), slow);
    expect(rendersOf('B').map((entry) => entry.realName)).not.toContain(ACCOUNTS.A.realName);
  });

  it('B의 프로필 요청이 실패해도 A의 실명을 그리지 않는다', async () => {
    const { user, queryClient } = await startAsA();
    current = 'B';
    profileMode.B = 'fail';

    await user.click(screen.getByRole('button', { name: 'Apple 로그인' }));

    await waitFor(() => expect(text('user')).toBe(ACCOUNTS.B.id), slow);
    await waitFor(() => expect(queryClient.getQueryState(profileQueryKeys.me())?.status).toBe('error'), slow);
    expect(text('name')).toBe('-');
    expect(rendersOf('B').map((entry) => entry.realName)).not.toContain(ACCOUNTS.A.realName);
  });

  it('A의 요청이 B로 바뀐 뒤에 끝나도 B 화면에 반영되지 않는다', async () => {
    profileMode.A = 'slow';
    const { user } = renderApp();
    // A의 프로필 요청이 도는 중에 B로 로그인한다.
    await waitFor(() => expect(text('user')).toBe(ACCOUNTS.A.id), slow);
    current = 'B';

    await user.click(screen.getByRole('button', { name: 'Apple 로그인' }));
    await waitFor(() => expect(text('name')).toBe(ACCOUNTS.B.realName), slow);

    // A의 늦은 응답(400ms)이 도착할 시간을 지나도 B의 실명 그대로다.
    await act(() => delay(600));
    expect(text('name')).toBe(ACCOUNTS.B.realName);
    expect(rendersOf('B').map((entry) => entry.realName)).not.toContain(ACCOUNTS.A.realName);
  });

  it('서버가 다른 사용자를 알려 주면(복귀 확인) A의 데이터를 버린다', async () => {
    const { user } = await startAsA();
    current = 'B';
    profileMode.B = 'slow';

    await user.click(screen.getByRole('button', { name: '다시 확인' }));

    await waitFor(() => expect(text('user')).toBe(ACCOUNTS.B.id), slow);
    await waitFor(() => expect(text('name')).toBe(ACCOUNTS.B.realName), slow);
    expect(rendersOf('B').map((entry) => entry.realName)).not.toContain(ACCOUNTS.A.realName);
  });
});

describe('같은 사용자', () => {
  it('복귀 확인에서 같은 사용자면 데이터를 버리지 않는다(다시 받는 동안 빈 화면 없음)', async () => {
    const { user, queryClient } = await startAsA();
    const before = renders.length;

    await user.click(screen.getByRole('button', { name: '다시 확인' }));
    await act(() => delay(200));

    expect(queryClient.getQueryData(profileQueryKeys.me())).toBeDefined();
    expect(renders.slice(before).map((entry) => entry.realName)).not.toContain(null);
    expect(text('name')).toBe(ACCOUNTS.A.realName);
  });

  it('토큰 재발급 알림에는 데이터를 버리지 않는다', async () => {
    const { queryClient } = await startAsA();

    // 재발급 API를 직접 불러 통신 계층의 재발급 알림을 낸다.
    await act(async () => {
      await refreshAccessToken();
    });

    expect(queryClient.getQueryData(profileQueryKeys.me())).toBeDefined();
    expect(text('name')).toBe(ACCOUNTS.A.realName);
  });

  it('복귀 확인이 연결 끊김으로 실패하면 로그아웃하지 않고 데이터도 그대로 둔다', async () => {
    const { user, queryClient } = await startAsA();
    server.use(http.get('*/api/auth/status', () => Response.error()));

    await user.click(screen.getByRole('button', { name: '다시 확인' }));
    await act(() => delay(200));

    expect(text('user')).toBe(ACCOUNTS.A.id);
    expect(queryClient.getQueryData(profileQueryKeys.me())).toBeDefined();
  });
});

describe('비로그인으로 바뀜', () => {
  it('세션이 만료되면 이전 사용자의 데이터를 버린다', async () => {
    const { queryClient } = await startAsA();

    // 재발급이 401이면 통신 계층이 만료를 알린다.
    server.use(http.post('*/api/auth/refresh', () => fail(401, 'UNAUTHORIZED', '다시 로그인해 주세요.')));
    await act(async () => {
      await refreshAccessToken().catch(() => {});
    });

    await waitFor(() => expect(text('user')).toBe('-'));
    expect(queryClient.getQueryData(profileQueryKeys.me())).toBeUndefined();
  });
});
