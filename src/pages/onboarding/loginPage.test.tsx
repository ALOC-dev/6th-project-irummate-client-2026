import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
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

describe('만 14세 이상 확인', () => {
  it('체크하기 전에는 로그인 버튼을 누를 수 없고, 체크하면 누를 수 있다', async () => {
    const { user } = await openLogin();
    const age = screen.getByRole('checkbox', { name: /저는 만 14세 이상입니다/ });

    expect(age).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('button', { name: '카카오 로그인' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeDisabled();

    await user.click(age);

    expect(age).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: '카카오 로그인' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeEnabled();
  });

  it('체크하지 않으면 Apple 로그인 창을 열지 않는다', async () => {
    const authorize = vi.spyOn(appleSignIn, 'authorize');
    const { user } = await openLogin();

    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    expect(authorize).not.toHaveBeenCalled();
  });

  it('"로그인 전 안내 보기"는 이용 연령 확인과 소셜 로그인 시 안내 전문을 연다', async () => {
    const { user } = await openLogin();

    await user.click(screen.getByRole('button', { name: '로그인 전 안내 보기' }));

    const sheet = await screen.findByRole('dialog', { name: '로그인 전 안내' });
    expect(within(sheet).getByRole('heading', { name: '이용 연령 확인' })).toBeInTheDocument();
    expect(within(sheet).getByRole('heading', { name: '소셜 로그인 시 안내' })).toBeInTheDocument();
  });
});

describe('Apple 로그인', () => {
  it('로그인이 끝나면 로그인 화면을 떠나 가입 단계 판정이 정한 화면으로 간다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'success', credential });
    const { user, router } = await openLogin();

    await user.click(screen.getByRole('checkbox', { name: /저는 만 14세 이상입니다/ }));
    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    await waitFor(() => expect(router.state.location.pathname).not.toBe(paths.login), slow);
  });

  it('Apple 로그인 창을 닫으면 안내 없이 로그인 화면에 남는다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({ status: 'cancelled' });
    const { user, router } = await openLogin();

    await user.click(screen.getByRole('checkbox', { name: /저는 만 14세 이상입니다/ }));
    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Apple로 등록' })).toBeEnabled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('실패하면 로그인 화면에 남아 실패 안내를 띄운다', async () => {
    vi.spyOn(appleSignIn, 'authorize').mockRejectedValue(new Error('AuthorizationError error 1000.'));
    const { user, router } = await openLogin();

    await user.click(screen.getByRole('checkbox', { name: /저는 만 14세 이상입니다/ }));
    await user.click(screen.getByRole('button', { name: 'Apple로 등록' }));

    expect(await screen.findByText('로그인하지 못했어요. 다시 시도해 주세요')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });
});
