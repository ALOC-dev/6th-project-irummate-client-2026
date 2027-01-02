import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { server } from '@test/msw/server';

import { fillAndSubmit, holdReviewLogin, openSheet, REVIEW_ID, setupReleaseBuild, slow } from '@test/reviewLogin';

// 심사용 계정 로그인: 요청 중 닫기(ADR 0030 결정 5).
// 20초 복구 시간은 시험마다 바꿔 쓴다. 기본값은 시험 중에 닿지 않을 만큼 길게 둔다.
const recovery = vi.hoisted(() => ({ ms: 60_000 }));
vi.mock('./loginRecovery', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./loginRecovery')>();
  return {
    ...actual,
    get LOGIN_RECOVERY_MS() {
      return recovery.ms;
    },
  };
});

const STALLED = '응답이 늦어지고 있어요. 계속 기다리거나 요청을 취소하고 다시 시도해 주세요';

setupReleaseBuild();

beforeEach(() => {
  recovery.ms = 60_000;
});

describe('심사용 로그인: 요청 중 닫기', () => {
  it('로그인 버튼을 연달아 눌러도 요청은 한 번이다', async () => {
    const { calls, release } = holdReviewLogin();
    const { user, router, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText('아이디'), REVIEW_ID);
    await user.type(within(sheet).getByLabelText('비밀번호'), 'test-password');
    const submit = within(sheet).getByRole('button', { name: '로그인' });

    await user.click(submit);
    await user.click(submit);
    await user.keyboard('{Enter}');
    release();

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
    expect(calls.count).toBe(1);
  });

  it('응답을 기다리는 동안 닫기 버튼·바깥 영역·뒤로가기로 닫히지 않고, 응답이 오면 홈으로 간다', async () => {
    const { release } = holdReviewLogin();
    const { user, router, sheet } = await openSheet({ history: [paths.privacyPolicy] });
    await fillAndSubmit(user, sheet);
    await within(sheet).findByRole('button', { name: '로그인 중' });

    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await user.click(screen.getByRole('button', { name: '시트 닫기' }));
    await act(() => router.navigate(-1));

    expect(router.state.location.pathname).toBe(paths.login);
    expect(router.state.location.search).toBe('?sheet=review');
    expect(screen.getByRole('dialog', { name: '심사용 계정 로그인' })).toBeInTheDocument();

    release();
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe(paths.privacyPolicy);
  });

  it('응답이 늦어지면 안내하고 닫을 수 있다. 다시 열어도 새 요청을 보내지 않고, 뒤늦게 성공하면 로그인을 마친다', async () => {
    recovery.ms = 200;
    const { calls, release } = holdReviewLogin();
    const { user, router, sheet } = await openSheet();
    await fillAndSubmit(user, sheet);

    expect(await within(sheet).findByRole('alert', {}, slow)).toHaveTextContent(STALLED);
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));

    await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));
    const reopened = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
    expect(within(reopened).getByRole('button', { name: '로그인 중' })).toBeDisabled();
    expect(within(reopened).getByLabelText('비밀번호')).toHaveValue('');
    expect(calls.count).toBe(1);

    release();
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
    expect(calls.count).toBe(1);
  });

  it('닫은 뒤 뒤늦게 성공해도 로그인을 마치고, 로그인 화면이 기록에 남지 않는다', async () => {
    recovery.ms = 200;
    const { release } = holdReviewLogin();
    const { user, router, sheet } = await openSheet({ history: [paths.privacyPolicy] });
    await fillAndSubmit(user, sheet);
    await within(sheet).findByRole('alert', {}, slow);
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));

    release();

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe(paths.privacyPolicy);
  });

  it('로그인 실패나 연결 끊김 뒤에 다시 시도할 수 있다', async () => {
    server.use(http.post('*/api/auth/review/login', () => HttpResponse.error(), { once: true }));
    const { user, router, sheet } = await openSheet();
    await fillAndSubmit(user, sheet);
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('네트워크 연결을 확인해 주세요');

    const password = within(sheet).getByLabelText('비밀번호');
    await user.clear(password);
    await user.type(password, 'wrong{Enter}');
    expect(await within(sheet).findByText('아이디 또는 비밀번호를 확인해 주세요')).toBeInTheDocument();

    await user.clear(password);
    await user.type(password, 'test-password{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
  });
});
