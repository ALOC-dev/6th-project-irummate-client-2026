import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { mswUserId } from '@test/msw/fixtures/session';
import { fail, ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';

import { fakeJwt, fillAndSubmit, openSheet, setupReleaseBuild, slow } from '@test/reviewLogin';

// 심사용 로그인: 응답이 늦을 때의 복구와 늦게 온 실패(ADR 0030 결정 5).
const recovery = vi.hoisted(() => ({ ms: 200 }));
vi.mock('./loginRecovery', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./loginRecovery')>();
  return {
    ...actual,
    get LOGIN_RECOVERY_MS() {
      return recovery.ms;
    },
  };
});

setupReleaseBuild();

// 첫 요청만 풀어 줄 때까지 붙잡고, 풀리면 reply로 답한다. 다음 요청부터는 기본 처리로 넘긴다.
function holdFirstRequest(reply: () => Response | Promise<Response>) {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const calls = { count: 0 };
  server.use(
    http.post('*/api/auth/review/login', async () => {
      calls.count += 1;
      if (calls.count > 1) return undefined;
      await gate;
      return reply();
    }),
  );
  return { calls, release };
}

async function closeAndReopen(user: Awaited<ReturnType<typeof openSheet>>['user'], sheet: HTMLElement) {
  await user.click(within(sheet).getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: '심사용 계정 로그인' })).not.toBeInTheDocument(), slow);
  await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));
  return screen.findByRole('dialog', { name: '심사용 계정 로그인' });
}

describe('심사용 로그인: 지연 복구', () => {
  it('응답이 오지 않으면 요청을 취소하고 다시 로그인할 수 있다. 중복 요청은 막는다', async () => {
    const { calls } = holdFirstRequest(() => HttpResponse.error());
    const { user, router, sheet } = await openSheet();
    await fillAndSubmit(user, sheet);

    await user.click(await within(sheet).findByRole('button', { name: '요청 취소' }, slow));
    expect(within(sheet).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(sheet).getByLabelText('비밀번호')).toHaveValue('test-password');
    await user.click(within(sheet).getByRole('button', { name: '로그인' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
    expect(calls.count).toBe(2);
  });

  it('취소한 요청이 같은 계정으로 늦게 성공해도, 다시 로그인한 세션을 끊지 않는다', async () => {
    const token = fakeJwt(mswUserId);
    const logout = vi.fn();
    server.use(
      http.post('*/api/auth/logout', () => {
        logout();
        return ok(null);
      }),
    );
    // 늦게 온 응답은 지금 사용자(msw-user-1)의 토큰을 준다. 다시 로그인한 요청은 기본 처리(msw 토큰)로 간다.
    const { release } = holdFirstRequest(() => ok({ status: 'LOGIN_SUCCESS', accessToken: token }));
    const { user, router, sheet } = await openSheet();
    await fillAndSubmit(user, sheet);
    await user.click(await within(sheet).findByRole('button', { name: '요청 취소' }, slow));
    await user.click(within(sheet).getByRole('button', { name: '로그인' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);

    release();
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(logout).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe(paths.home);
  });

  it.each([
    ['401', () => fail(401, 'UNAUTHORIZED', '인증이 필요합니다.'), '아이디 또는 비밀번호를 확인해 주세요'],
    ['연결 끊김', () => HttpResponse.error(), '네트워크 연결을 확인해 주세요'],
    ['서버 오류', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), '로그인하지 못했어요. 다시 시도해 주세요'],
  ])('닫았다 다시 연 뒤 늦게 온 실패(%s)를 지금 열린 시트에 보이고, 다시 시도하면 로그인된다', async (_, reply, message) => {
    const { release } = holdFirstRequest(reply);
    const { user, router, sheet } = await openSheet();
    await fillAndSubmit(user, sheet);
    await within(sheet).findByRole('button', { name: '요청 취소' }, slow);

    const reopened = await closeAndReopen(user, sheet);
    expect(within(reopened).getByRole('button', { name: '로그인 중' })).toBeDisabled();
    release();

    expect(await within(reopened).findByRole('alert', {}, slow)).toHaveTextContent(message);
    expect(within(reopened).queryByRole('button', { name: '요청 취소' })).not.toBeInTheDocument();
    await fillAndSubmit(user, reopened);
    await waitFor(() => expect(within(reopened).queryByRole('alert')).not.toBeInTheDocument());
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
  });

  it('이미 끝난 요청의 실패는 시트를 다시 열면 남지 않는다', async () => {
    server.use(http.post('*/api/auth/review/login', () => fail(401, 'UNAUTHORIZED', '인증이 필요합니다.'), { once: true }));
    const { user, sheet } = await openSheet();
    await fillAndSubmit(user, sheet);
    await within(sheet).findByRole('alert');

    const reopened = await closeAndReopen(user, sheet);
    expect(within(reopened).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(reopened).getByLabelText('아이디')).toHaveValue('');
  });
});
