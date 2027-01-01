import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };

// 신규 회원이 카카오 로그인에서 돌아온 상태로 시작한다(콜백이 임시 가입 토큰을 받아 가입 화면으로 보냄).
async function openSignup() {
  setSessionScenario({ session: 'anonymous', newMember: true });
  const state = 'signup-state-0123456789abcdef';
  window.sessionStorage.setItem('irummate.kakaoOAuthState', state);
  const user = userEvent.setup();
  const view = renderWithProviders({ route: `${paths.kakaoCallback}?${new URLSearchParams({ code: 'auth-code', state }).toString()}` });
  await screen.findByRole('heading', { name: screenHeading('ON-02') }, slow);
  expect(view.router.state.location.pathname).toBe(paths.signup);
  return { ...view, user };
}

const signupButton = () => screen.getByRole('button', { name: '동의하고 가입하기' });

describe('신규 회원 가입 화면', () => {
  it('만 14세 확인과 필수 약관 2개를 모두 체크해야 가입 버튼이 켜진다', async () => {
    const { user } = await openSignup();

    expect(signupButton()).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /서비스 이용약관/ }));
    await user.click(screen.getByRole('checkbox', { name: /개인정보 수집·이용 동의/ }));
    expect(signupButton()).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: /만 14세 이상입니다/ }));
    expect(signupButton()).toBeEnabled();
  });

  it('전체 동의에 만 14세 확인도 들어간다. 가입하면 로그인되고 다음 가입 단계(소개)로 간다', async () => {
    const { user, router } = await openSignup();

    await user.click(screen.getByRole('checkbox', { name: '약관 전체 동의' }));
    expect(screen.getByRole('checkbox', { name: /만 14세 이상입니다/ })).toHaveAttribute('aria-checked', 'true');
    await user.click(signupButton());

    expect(await screen.findByRole('heading', { name: screenHeading('ON-03') }, slow)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.onboarding.intro);
  });

  it('임시 가입 토큰이 만료됐으면 안내와 함께 로그인 화면으로 간다', async () => {
    const { user, router } = await openSignup();
    server.use(http.post('*/api/auth/signup', () => fail(400, 'INVALID_SIGNUP_TOKEN', '가입 요청이 만료되었거나 유효하지 않습니다. 소셜 인증을 다시 진행해 주세요.')));

    await user.click(screen.getByRole('checkbox', { name: '약관 전체 동의' }));
    await user.click(signupButton());

    expect(await screen.findByText('가입 시간이 지났어요. 다시 로그인해 주세요', undefined, slow)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it('가입 요청이 다른 이유로 실패하면 화면에 남아 안내한다', async () => {
    const { user, router } = await openSignup();
    server.use(http.post('*/api/auth/signup', () => fail(409, 'CONSENT_VERSION_CONFLICT', '동의 문서 버전이 최신이 아닙니다.')));

    await user.click(screen.getByRole('checkbox', { name: '약관 전체 동의' }));
    await user.click(signupButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('동의 문서 버전이 최신이 아닙니다.');
    expect(router.state.location.pathname).toBe(paths.signup);
  });

  it('뒤로 가면 가입을 그만두고(서버에 취소 알림) 로그인 화면으로 간다. 다시 가입 화면을 열면 로그인 화면으로 돌아간다', async () => {
    const { user, router } = await openSignup();
    const cancelled: unknown[] = [];
    server.events.on('request:start', async ({ request }) => {
      if (new URL(request.url).pathname === '/api/auth/signup/cancel') cancelled.push(await request.clone().json());
    });

    await user.click(screen.getByRole('button', { name: '로그인으로 돌아가기' }));
    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    // 서버에 취소를 한 번만 알린다(로그인 화면이 열릴 때 또 부르지만 토큰이 이미 없다).
    await waitFor(() => expect(cancelled).toEqual([{ signupToken: 'msw-signup-token' }]));

    await router.navigate(paths.signup);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.login));
  });

  it('임시 가입 토큰 없이 주소로 열면 로그인 화면으로 간다', async () => {
    setSessionScenario({ session: 'anonymous' });
    const { router } = renderWithProviders({ route: paths.signup });

    expect(await screen.findByText('가입 시간이 지났어요. 다시 로그인해 주세요', undefined, slow)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });
});

describe('기존 회원의 만 14세 확인', () => {
  it('확인 기록이 없으면 확인 화면을 먼저 열고, 확인하면 원래 화면(홈)으로 간다', async () => {
    setSessionScenario({ session: 'certified', ageConfirmed: false });
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.home });

    expect(await screen.findByRole('heading', { name: /만 14세 이상인지/ }, slow)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.onboarding.age);
    const confirm = screen.getByRole('button', { name: '확인' });
    expect(confirm).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: '저는 만 14세 이상입니다.' }));
    await user.click(confirm);

    expect(await screen.findByRole('heading', { name: screenHeading('HM-01') }, slow)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.home);
  });
});
