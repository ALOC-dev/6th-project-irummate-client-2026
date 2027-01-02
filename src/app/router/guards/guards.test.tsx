import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { authClientBindings } from '@features/auth';
import { appleSignIn, runtime } from '@shared/platform';
import { setSessionScenario, type SessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

import { paths } from '../paths';

// [설명, 시나리오, 출발 경로, 도착 경로, 도착 화면 ID]
const cases: Array<[string, SessionScenario, string, string, string]> = [
  ['미로그인 → 로그인', { session: 'anonymous' }, paths.entry, paths.login, 'ON-01'],
  ['미로그인이 탭 화면을 열면 → 로그인', { session: 'anonymous' }, paths.match, paths.login, 'ON-01'],
  ['가입 중(terms) → 약관', { session: 'onboarding', stage: 'terms' }, paths.entry, paths.onboarding.terms, 'ON-02'],
  ['가입 중(intro) → 소개', { session: 'onboarding', stage: 'intro' }, paths.entry, paths.onboarding.intro, 'ON-03'],
  ['가입 중(profile) → 기본 정보', { session: 'onboarding', stage: 'profile' }, paths.entry, paths.onboarding.profile, 'ON-04'],
  ['가입 중(nickname) → 닉네임', { session: 'onboarding', stage: 'nickname' }, paths.entry, paths.onboarding.nickname, 'ON-06'],
  ['닉네임 단계에서 기본 정보를 열면 → 닉네임', { session: 'onboarding', stage: 'nickname' }, paths.onboarding.profile, paths.onboarding.nickname, 'ON-06'],
  ['닉네임 단계에서 인증 화면을 열면 → 닉네임', { session: 'onboarding', stage: 'nickname' }, paths.onboarding.certification, paths.onboarding.nickname, 'ON-06'],
  ['인증 단계에서 닉네임으로 건너뛰면 → 인증', { session: 'onboarding', stage: 'certification' }, paths.onboarding.nickname, paths.onboarding.certification, 'ON-05'],
  ['가입 중(certification) → 기숙사 인증', { session: 'onboarding', stage: 'certification' }, paths.entry, paths.onboarding.certification, 'ON-05'],
  ['가입 중에 다음 단계를 건너뛰면 → 현재 단계', { session: 'onboarding', stage: 'terms' }, paths.onboarding.certification, paths.onboarding.terms, 'ON-02'],
  ['가입 중에 홈을 열면 → 현재 단계', { session: 'onboarding', stage: 'profile' }, paths.home, paths.onboarding.profile, 'ON-04'],
  ['기본 정보 단계에서 소개를 다시 볼 수 있다', { session: 'onboarding', stage: 'profile' }, paths.onboarding.intro, paths.onboarding.intro, 'ON-03'],
  ['소개 단계에서 기본 정보로 건너뛰면 → 소개', { session: 'onboarding', stage: 'intro' }, paths.onboarding.profile, paths.onboarding.intro, 'ON-03'],
  ['인증 단계에서 끝낸 약관으로 돌아가면 → 인증', { session: 'onboarding', stage: 'certification' }, paths.onboarding.terms, paths.onboarding.certification, 'ON-05'],
  ['인증 단계에서 기본 정보를 고치러 갈 수 있다', { session: 'onboarding', stage: 'certification' }, paths.onboarding.profile, paths.onboarding.profile, 'ON-04'],
  ['인증 심사 중이 기본 정보를 열면 → 홈', { session: 'pending' }, paths.onboarding.profile, paths.home, 'HM-01'],
  ['인증 심사 중 → 홈', { session: 'pending' }, paths.entry, paths.home, 'HM-01'],
  ['인증 심사 중에도 탭 화면을 연다', { session: 'pending' }, paths.match, paths.match, 'MC-01'],
  ['인증 심사 중이 가입 화면을 열면 → 홈', { session: 'pending' }, paths.onboarding.certification, paths.home, 'HM-01'],
  ['인증 건너뜀 → 홈', { session: 'uncertified' }, paths.entry, paths.home, 'HM-01'],
  ['인증 건너뜀도 탭 화면을 연다', { session: 'uncertified' }, paths.match, paths.match, 'MC-01'],
  ['인증 건너뜀은 인증 화면을 다시 열 수 있다', { session: 'uncertified' }, paths.onboarding.certification, paths.onboarding.certification, 'ON-05'],
  ['인증 건너뜀이 닉네임을 열면 → 홈', { session: 'uncertified' }, paths.onboarding.nickname, paths.home, 'HM-01'],
  ['인증 완료 → 홈', { session: 'certified' }, paths.entry, paths.home, 'HM-01'],
  ['인증 완료가 가입 화면을 열면 → 홈', { session: 'certified' }, paths.onboarding.terms, paths.home, 'HM-01'],
  ['인증 완료가 관리자 화면을 열면 → 홈', { session: 'certified' }, paths.admin.home, paths.home, 'HM-01'],
  ['없는 경로 → 첫 화면', { session: 'certified' }, '/nowhere', paths.home, 'HM-01'],
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('가드', () => {
  it.each(cases)('%s', async (_name, scenario, from, to, screenId) => {
    setSessionScenario(scenario);
    const { router } = renderWithProviders({ route: from });
    expect(await screen.findByRole('heading', { name: screenHeading(screenId) })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(to);
  });
});

describe('로그인 전에 가려던 화면', () => {
  async function openAnonymously(route: string) {
    setSessionScenario({ session: 'anonymous' });
    const view = renderWithProviders({ route });
    expect(await screen.findByRole('heading', { name: screenHeading('ON-01') })).toBeInTheDocument();
    view.unmount();
    authClientBindings.clearAccessToken();
  }

  it('로그인을 마치면 가려던 화면으로 돌아간다', async () => {
    await openAnonymously(paths.chatRoom('3'));

    setSessionScenario({ session: 'certified' });
    const { router } = renderWithProviders({ route: paths.entry });

    expect(await screen.findByRole('heading', { name: /^CH-02 / })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.chatRoom('3'));
  });

  it('한 번 돌아가면 다음 진입은 단계 첫 화면이다', async () => {
    await openAnonymously(paths.match);
    setSessionScenario({ session: 'certified' });
    const first = renderWithProviders({ route: paths.entry });
    expect(await screen.findByRole('heading', { name: /^MC-01 / })).toBeInTheDocument();
    first.unmount();

    const { router } = renderWithProviders({ route: paths.entry });

    expect(await screen.findByRole('heading', { name: /^HM-01 / })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.home);
  });

  it('가입 중인 사용자는 가려던 화면 대신 가입 단계로 간다', async () => {
    await openAnonymously(paths.match);

    setSessionScenario({ session: 'onboarding', stage: 'terms' });
    const { router } = renderWithProviders({ route: paths.entry });

    expect(await screen.findByRole('heading', { name: screenHeading('ON-02') })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.onboarding.terms);
  });
});

describe('로그인 화면(GuestGate)', () => {
  it.each<[string, SessionScenario, 'app' | 'admin-web', string, string]>([
    ['비로그인은 로그인 화면을 본다', { session: 'anonymous' }, 'app', paths.login, 'ON-01'],
    ['로그인한 사용자가 로그인 화면을 열면 → 홈', { session: 'certified' }, 'app', paths.home, 'HM-01'],
    ['가입 중인 사용자가 로그인 화면을 열면 → 가입 단계', { session: 'onboarding', stage: 'profile' }, 'app', paths.onboarding.profile, 'ON-04'],
    ['관리자가 로그인 화면을 열면 → 관리자 홈', { session: 'admin' }, 'app', paths.admin.home, '관리자 홈'],
    ['관리자 웹의 일반 계정은 로그인 화면에 남는다(관리자로 다시 로그인)', { session: 'certified' }, 'admin-web', paths.login, 'ON-01'],
  ])('%s', async (_name, scenario, target, to, screenId) => {
    setSessionScenario(scenario);
    const { router } = renderWithProviders({ route: paths.login, target });
    const name = screenId === '관리자 홈' ? /^관리자 홈$/ : screenHeading(screenId);
    expect(await screen.findByRole('heading', { name })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(to);
  });

  it('로그인한 사용자가 기록 뒤로가기로 로그인 화면에 가도 홈으로 대체된다', async () => {
    setSessionScenario({ session: 'certified' });
    const { router } = renderWithProviders({ route: paths.home });
    expect(await screen.findByRole('heading', { name: screenHeading('HM-01') })).toBeInTheDocument();
    // 앞 기록에 로그인 화면이 남아 있던 상황을 만든다.
    await act(() => router.navigate(paths.login));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.home));
    expect(screen.queryByRole('heading', { name: screenHeading('ON-01') })).not.toBeInTheDocument();
  });

  it('로그인 전에 가려던 화면은 Apple 로그인 뒤에도 돌아간다', async () => {
    vi.spyOn(runtime, 'platform').mockReturnValue('ios');
    vi.spyOn(appleSignIn, 'authorize').mockResolvedValue({
      status: 'success',
      credential: { identityToken: 'id-token', authorizationCode: 'auth-code' },
    });
    setSessionScenario({ session: 'anonymous' });
    const { router } = renderWithProviders({ route: paths.match });
    expect(await screen.findByRole('heading', { name: screenHeading('ON-01') })).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Apple로 등록' }));

    expect(await screen.findByRole('heading', { name: /^MC-01 / }, { timeout: 5000 })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.match);
  });
});
