import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { env } from '@shared/config/env';
import { appleSignIn, runtime } from '@shared/platform';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };
const credential = { identityToken: 'id-token', authorizationCode: 'auth-code' };

// Apple 버튼은 iOS 앱에서만 보인다. 기본값은 iOS로 두고, 다른 기기는 테스트에서 바꾼다.
async function openLogin(platform: 'ios' | 'android' | 'web' = 'ios') {
  vi.spyOn(runtime, 'platform').mockReturnValue(platform);
  setSessionScenario({ session: 'anonymous' });
  const user = userEvent.setup();
  const view = renderWithProviders({ route: paths.login });
  await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
  return { ...view, user };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('로그인 화면의 소셜 로그인 버튼', () => {
  it('카카오가 위, Apple이 아래에 있다', async () => {
    await openLogin();
    const kakao = screen.getByRole('button', { name: '카카오 로그인' });
    const apple = screen.getByRole('button', { name: 'Apple로 등록' });
    // 문서 순서상 카카오 버튼이 Apple 버튼보다 앞에 온다.
    expect(kakao.compareDocumentPosition(apple) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(['android', 'web'] as const)('%s에서는 Apple 버튼이 보이지 않는다', async (platform) => {
    await openLogin(platform);
    expect(screen.getByRole('button', { name: '카카오 로그인' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apple로 등록' })).not.toBeInTheDocument();
  });
});

describe('로그인 전 확인', () => {
  it('만 14세 확인 없이 바로 로그인 버튼을 누를 수 있다(확인은 가입할 때 받음)', async () => {
    await openLogin();

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '카카오 로그인' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeEnabled();
  });

  it('"로그인 전 안내 보기"는 소셜 로그인 시 안내 전문을 연다', async () => {
    const { user } = await openLogin();

    await user.click(screen.getByRole('button', { name: '로그인 전 안내 보기' }));

    const sheet = await screen.findByRole('dialog', { name: '로그인 전 안내' });
    expect(within(sheet).getByRole('heading', { name: '소셜 로그인 시 안내' })).toBeInTheDocument();
    expect(within(sheet).queryByRole('heading', { name: '이용 연령 확인' })).not.toBeInTheDocument();
  });
});

describe('Apple 로그인', () => {
  it('로그인이 끝나면 로그인 화면을 떠나 가입 단계 판정이 정한 화면으로 간다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { user, router } = await openLogin();

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    await waitFor(() => expect(router.state.location.pathname).not.toBe(paths.login), slow);
  });

  it('Apple 로그인 창을 닫으면 안내 없이 로그인 화면에 남는다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'cancelled' });
    const { user, router } = await openLogin();

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeEnabled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('실패하면 로그인 화면에 남아 실패 안내를 띄운다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockRejectedValue(new Error('AuthorizationError error 1000.'));
    const { user, router } = await openLogin();

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    expect(await screen.findByText('로그인하지 못했어요. 다시 시도해 주세요')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('신규 회원이면 가입(약관) 화면으로 간다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { user, router } = await openLogin();
    setSessionScenario({ session: 'anonymous', newMember: true });

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.signup), slow);
  });
});

describe('심사용 계정 로그인: 출시 앱 빌드가 아닐 때', () => {
  // 시험 환경(MODE=test)은 출시 빌드가 아니다. 테스트 배포·관리자 웹·개발 서버와 같다.
  it('버튼이 보이지 않는다', async () => {
    await openLogin();

    expect(env.showReviewLogin).toBe(false);
    expect(screen.getByRole('button', { name: '로그인 전 안내 보기' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '심사용 계정 로그인' })).not.toBeInTheDocument();
  });

  it('주소에 ?sheet=review가 있어도 시트를 열지 않는다', async () => {
    vi.spyOn(runtime, 'platform').mockReturnValue('ios');
    setSessionScenario({ session: 'anonymous' });
    renderWithProviders({ route: `${paths.login}?sheet=review` });
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);

    expect(screen.queryByRole('dialog', { name: '심사용 계정 로그인' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('비밀번호')).not.toBeInTheDocument();
  });
});

describe('심사용 계정 로그인: 출시 앱 빌드', () => {
  const original = env.showReviewLogin;

  beforeEach(() => {
    Object.assign(env, { showReviewLogin: true });
  });

  afterEach(() => {
    Object.assign(env, { showReviewLogin: original });
  });

  async function openSheet() {
    const view = await openLogin();
    await view.user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));
    const sheet = await screen.findByRole('dialog', { name: '심사용 계정 로그인' });
    return { ...view, sheet };
  }

  it('아이디와 비밀번호로 로그인하면 홈으로 간다', async () => {
    const { user, router, sheet } = await openSheet();
    expect(within(sheet).getByRole('button', { name: '로그인' })).toBeDisabled();

    await user.type(within(sheet).getByLabelText('아이디'), 'irummate.review.c@irummate.com');
    await user.type(within(sheet).getByLabelText('비밀번호'), 'test-password');
    await user.click(within(sheet).getByRole('button', { name: '로그인' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home), slow);
  });

  it('틀리면 시트 안에 안내하고 로그인 화면에 남는다', async () => {
    const { user, router, sheet } = await openSheet();

    await user.type(within(sheet).getByLabelText('아이디'), 'irummate.review.c');
    await user.type(within(sheet).getByLabelText('비밀번호'), 'wrong{Enter}');

    expect(await within(sheet).findByRole('alert')).toHaveTextContent('아이디 또는 비밀번호를 확인해 주세요');
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('닫았다 다시 열면 입력한 값이 남지 않는다', async () => {
    const { user, router, sheet } = await openSheet();
    await user.type(within(sheet).getByLabelText('비밀번호'), 'test-password');
    await user.click(within(sheet).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));

    await user.click(screen.getByRole('button', { name: '심사용 계정 로그인' }));

    await waitFor(() => expect(screen.getByLabelText('비밀번호')).toHaveValue(''));
  });
});
