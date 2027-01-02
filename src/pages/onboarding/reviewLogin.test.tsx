import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';

import { fillAndSubmit, openLogin, openSheet, REVIEW_ID, setupReleaseBuild, slow } from '@test/reviewLogin';

// 심사용 계정 로그인: 방문 기록, 시트를 다시 열 때의 입력값, 카카오 오류 표시(ADR 0030 결정 4).
// 요청 중 닫기는 reviewLoginPending.test.tsx.
const LOGIN_FAILED = '로그인하지 못했어요. 다시 시도해 주세요';

setupReleaseBuild();

describe('심사용 로그인: 방문 기록', () => {
  it('로그인한 뒤 뒤로가기로 로그인 화면에 돌아가지 않는다', async () => {
    const { user, router, sheet } = await openSheet({ history: [paths.privacyPolicy] });

    await fillAndSubmit(user, sheet);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);

    await act(() => router.navigate(-1));

    expect(router.state.location.pathname).toBe(paths.privacyPolicy);
  });
});

describe('심사용 로그인: 시트를 다시 열 때 입력값', () => {
  beforeEach(() => {
    // 닫힘 애니메이션을 쓰는 환경처럼 만든다. 시트는 닫히는 동안에도 잠시 그려져 있다.
    Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: () => [] });
  });

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'getAnimations');
  });

  it('닫히는 도중에 다시 열어도 아이디·비밀번호가 남지 않는다', async () => {
    const { user, router, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText('아이디'), REVIEW_ID);
    await user.type(within(sheet).getByLabelText('비밀번호'), 'test-password');

    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    // 아직 닫힘 애니메이션 중이라 같은 시트가 그려져 있다.
    expect(screen.getByRole('dialog', { name: '심사용 계정 로그인', hidden: true })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));

    const reopened = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
    expect(within(reopened).getByLabelText('아이디')).toHaveValue('');
    expect(within(reopened).getByLabelText('비밀번호')).toHaveValue('');
  });

  it('로그인에 실패한 뒤 닫았다 열면 오류 안내가 사라진다', async () => {
    const { user, router, sheet } = await openSheet();
    await fillAndSubmit(user, sheet, 'wrong');
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('아이디 또는 비밀번호를 확인해 주세요');

    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));

    const reopened = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
    expect(within(reopened).queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('로그인 오류 표시(?error)', () => {
  it('처음 읽을 때 주소에서 error만 지우고 안내는 한 번 띄운다', async () => {
    const { router } = await openLogin({ route: `${paths.login}?error=failed` });

    await waitFor(() => expect(router.state.location.search).toBe(''));
    // 안내가 사라지기 전에 지운다.
    expect(screen.getByText(LOGIN_FAILED)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);

    await waitFor(() => expect(screen.queryByText(LOGIN_FAILED)).not.toBeInTheDocument(), slow);
    expect(router.state.location.search).toBe('');
  });

  it('안내가 떠 있는 동안 심사용 로그인을 열어도, 안내가 사라진 뒤 시트와 입력값이 남는다', async () => {
    const { user, router } = await openLogin({ route: `${paths.login}?error=failed` });
    await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));
    const sheet = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
    expect(screen.getByText(LOGIN_FAILED)).toBeInTheDocument();
    await user.type(within(sheet).getByLabelText('아이디'), REVIEW_ID);
    await user.type(within(sheet).getByLabelText('비밀번호'), 'test-password');

    await waitFor(() => expect(screen.queryByText(LOGIN_FAILED)).not.toBeInTheDocument(), slow);

    expect(router.state.location.search).toBe('?sheet=review');
    expect(within(sheet).getByLabelText('아이디')).toHaveValue(REVIEW_ID);
    expect(within(sheet).getByLabelText('비밀번호')).toHaveValue('test-password');

    // 기록 뒤로가기로 닫히고, 지운 오류 표시와 안내가 다시 살아나지 않는다.
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(router.state.location.pathname).toBe(paths.login);
    expect(screen.queryByText(LOGIN_FAILED)).not.toBeInTheDocument();
  });
});
