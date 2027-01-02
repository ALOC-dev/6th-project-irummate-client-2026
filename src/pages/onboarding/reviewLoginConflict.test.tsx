import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { appleSignIn, runtime, type AppleSignInResult } from '@shared/platform';
import { mswAccessToken, serverUserBase } from '@test/msw/fixtures/session';
import { ok } from '@test/msw/handlers/envelope';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { twoAccountServer } from '@test/msw/twoAccounts';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

import { fillAndSubmit, openLogin, openSheet, setupReleaseBuild, slow } from '@test/reviewLogin';

// 심사용 로그인과 다른 로그인 방식의 충돌, 로그인된 채 로그인 화면에 남는 계정(ADR 0030).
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

const credential = { identityToken: 'id-token', authorizationCode: 'auth-code' };

describe('심사용 로그인과 다른 로그인의 충돌', () => {
  it('늦어진 시트를 닫고 Apple(B)로 로그인한 뒤 심사용 응답(A)이 와도 A로 바뀌지 않는다. A 세션을 끊고 다시 로그인을 안내한다', async () => {
    const { state, releaseReview } = twoAccountServer();
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { user, router, sheet } = await openSheet({ platform: 'ios' });
    await fillAndSubmit(user, sheet);
    await within(sheet).findByRole('button', { name: '요청 취소' }, slow);
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);

    releaseReview();

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.login), slow);
    expect(await screen.findByText('로그인 정보가 바뀌어 로그아웃했어요. 다시 로그인해 주세요')).toBeInTheDocument();
    expect(state.statusAsA).toBe(0);
    await waitFor(() => expect(state.tokenLogouts).toEqual(['a']));
    expect(state.cookieLogouts).toBe(0);
  });

  it('Apple 로그인 중에는 심사용 계정 로그인을 열지 못한다', async () => {
    let finishApple: (result: AppleSignInResult) => void = () => undefined;
    vi.spyOn(appleSignIn, 'authorize').mockReturnValue(
      new Promise((resolve) => {
        finishApple = resolve;
      }),
    );
    const { user } = await openLogin({ platform: 'ios' });

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '심사용 계정 로그인' })).toBeDisabled());

    act(() => finishApple({ status: 'cancelled' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '심사용 계정 로그인' })).toBeEnabled());
  });
});

describe('로그인된 채 로그인 화면에 남는 계정', () => {
  it('정지 계정(로그인됨, 가입 단계 login)은 로그인 화면에 남고, 심사용 시트를 열어도 닫히지 않는다', async () => {
    vi.spyOn(runtime, 'platform').mockReturnValue('android');
    setSessionScenario({ session: 'certified' });
    server.use(
      http.get('*/api/auth/status', ({ request }) =>
        request.headers.get('Authorization') === `Bearer ${mswAccessToken}`
          ? ok({ authenticated: true, user: { ...serverUserBase, status: 'BANNED', detailsCompleted: true } })
          : undefined,
      ),
    );
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.login });
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    // 로그인 상태가 된 뒤에 연다(자동 닫기가 로그인 상태만 보고 닫던 문제).
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.login));

    await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));
    const sheet = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(sheet).toBeInTheDocument();
    expect(router.state.location.search).toBe('?sheet=review');
  });
});
