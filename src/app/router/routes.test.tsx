import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { MSW_ADMIN_CERTIFICATION_IDS } from '@test/msw/fixtures/admin';
import { setSessionScenario, type SessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

import { paths } from './paths';

const anonymous: SessionScenario = { session: 'anonymous' };
const certified: SessionScenario = { session: 'certified' };
const onboarding = (stage: 'terms' | 'intro' | 'profile' | 'nickname' | 'certification'): SessionScenario => ({ session: 'onboarding', stage });

// 화면 19개: [경로, 시나리오, 화면 ID]
// 카카오 콜백(ON-00)은 처리 중에만 잠깐 보이고 바로 다른 화면으로 가므로 아래에서 따로 시험한다.
const screens: Array<[string, SessionScenario, string]> = [
  [paths.login, anonymous, 'ON-01'],
  [paths.onboarding.terms, onboarding('terms'), 'ON-02'],
  [paths.onboarding.intro, onboarding('intro'), 'ON-03'],
  [paths.onboarding.profile, onboarding('profile'), 'ON-04'],
  [paths.onboarding.nickname, onboarding('nickname'), 'ON-06'],
  [paths.onboarding.certification, onboarding('certification'), 'ON-05'],
  [paths.home, certified, 'HM-01'],
  [paths.notifications, certified, 'HM-02'],
  [paths.notices, certified, 'HM-03'],
  [paths.match, certified, 'MC-01'],
  [paths.mateProfile('7'), certified, 'MC-02'],
  [paths.matchResult('7'), certified, 'MC-03'],
  [paths.mate, certified, 'MT-01'],
  [paths.chats, certified, 'CH-01'],
  [paths.chatRoom('3'), certified, 'CH-02'],
  [paths.my, certified, 'MY-01'],
  [paths.survey, certified, 'MY-02'],
  [paths.policy('tos'), certified, 'MY-03'],
  [paths.notificationSettings, certified, 'MY-05'],
  [paths.blockedUsers, certified, 'MY-06'],
];

const admin: SessionScenario = { session: 'admin' };

// 관리자 화면 12개: [경로, 제목 패턴]. 상세는 목록 아래 중첩 화면이라 목록 제목과 함께 보인다.
const adminScreens: Array<[string, RegExp]> = [
  [paths.admin.home, /^관리자 홈$/],
  [paths.admin.users, /^가입 사용자$/],
  [paths.admin.user('msw-member-12'), /^테스트12$/],
  [paths.admin.certifications, /^기숙사 인증$/],
  [paths.admin.certification(MSW_ADMIN_CERTIFICATION_IDS.pending), /^테스트10$/],
  [paths.admin.monitoring, /^지표$/],
  [paths.admin.reports, /^신고$/],
  [paths.admin.report('msw-report-05'), /^신고 상세$/],
  [paths.admin.matchingConfig, /^매칭 일정$/],
  [paths.admin.dormitorySchedules, /^생활관 일정$/],
  [paths.admin.faqs, /^이룸봇 FAQ$/],
  [paths.admin.announcement, /^공지 알림 발송$/],
];

describe('라우트 골격 (앱)', () => {
  it.each(screens)('%s → %s', async (route, scenario, screenId) => {
    setSessionScenario(scenario);
    renderWithProviders({ route });
    // 화면은 지연 로딩이라 큰 화면(매칭 탭·MY 등)은 처음 불러오는 데 1초를 넘길 수 있다(기본 대기 3초, src/test/setup.ts).
    expect(await screen.findByRole('heading', { name: screenHeading(screenId) })).toBeInTheDocument();
  });

  // 앱 심사·구글 플레이용 공개 주소: 로그인하지 않아도, 로그인해 있어도 같은 문서가 열린다.
  it.each([
    [paths.termsOfService, anonymous, '서비스 이용약관'],
    [paths.privacyPolicy, anonymous, '개인정보 처리방침'],
    [paths.privacyPolicy, certified, '개인정보 처리방침'],
  ] as const)('공개 문서 %s (%o)', async (route, scenario, title) => {
    setSessionScenario(scenario);
    const { router } = renderWithProviders({ route });
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(route);
  });

  it('계정 삭제 주소(/privacy#delete-account)는 개인정보 처리방침 제5항 제목에 닿는다', async () => {
    setSessionScenario(anonymous);
    renderWithProviders({ route: `${paths.privacyPolicy}#delete-account` });
    const heading = await screen.findByRole('heading', { name: /^제5항\. 계정 삭제/ });
    expect(heading).toHaveAttribute('id', 'delete-account');
  });

  it('책갈피가 깨진 주소여도 개인정보 처리방침이 열린다', async () => {
    setSessionScenario(anonymous);
    renderWithProviders({ route: `${paths.privacyPolicy}#%` });
    expect(await screen.findByRole('heading', { level: 1, name: '개인정보 처리방침' })).toBeInTheDocument();
  });

  it('코드 없이 카카오 콜백에 오면 로그인으로 간다', async () => {
    setSessionScenario(anonymous);
    const { router } = renderWithProviders({ route: paths.kakaoCallback });
    expect(await screen.findByRole('heading', { name: screenHeading('ON-01') })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });

  it.each(adminScreens)('관리자 %s → %s', async (route, heading) => {
    setSessionScenario(admin);
    renderWithProviders({ route });
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('상세 화면은 목록 아래에 함께 그린다', async () => {
    setSessionScenario(admin);
    renderWithProviders({ route: paths.admin.user('msw-member-12') });
    expect(await screen.findByRole('heading', { name: /^테스트12$/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^가입 사용자$/ })).toBeInTheDocument();
  });

  it('관리자 홈 허브의 메뉴를 누르면 그 화면으로 간다', async () => {
    const user = userEvent.setup();
    setSessionScenario(admin);
    const { router } = renderWithProviders({ route: paths.admin.home });
    const hub = await screen.findByRole('navigation', { name: '관리자 메뉴' });
    await user.click(within(hub).getByRole('button', { name: '공지 발송' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.announcement));
    expect(await screen.findByRole('heading', { name: /^공지 알림 발송$/ })).toBeInTheDocument();
  });

  it('관리자 화면에는 하단 탭이 없다', async () => {
    setSessionScenario(admin);
    renderWithProviders({ route: paths.admin.users });
    await screen.findByRole('heading', { name: /^가입 사용자$/ });
    expect(screen.queryByRole('navigation', { name: '하단 탭' })).not.toBeInTheDocument();
  });

  it('인증 완료 사용자가 관리자 하위 화면을 열면 홈으로 간다', async () => {
    setSessionScenario(certified);
    const { router } = renderWithProviders({ route: paths.admin.certification('c-1') });
    expect(await screen.findByRole('heading', { name: screenHeading('HM-01') })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.home);
  });

  it('하단 탭은 탭 화면에서만 보인다', async () => {
    renderWithProviders({ route: paths.home });
    expect(await screen.findByRole('navigation', { name: '하단 탭' })).toBeInTheDocument();
  });

  it('하단 탭은 지금 탭을 표시하고, 누르면 그 탭 화면으로 간다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.home });
    const nav = await screen.findByRole('navigation', { name: '하단 탭' });
    expect(within(nav).getByRole('button', { name: '홈' })).toHaveAttribute('aria-current', 'page');
    await user.click(within(nav).getByRole('button', { name: 'MY' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.my));
    // 주소가 바뀐 뒤 화면(MY)을 그리고 나서야 하단 탭 표시가 바뀐다.
    await waitFor(() =>
      expect(within(screen.getByRole('navigation', { name: '하단 탭' })).getByRole('button', { name: 'MY' })).toHaveAttribute('aria-current', 'page'),
    );
  });

  it('스택 화면에는 하단 탭이 없다', async () => {
    renderWithProviders({ route: paths.survey });
    await screen.findByRole('heading', { name: /^MY-02 / });
    expect(screen.queryByRole('navigation', { name: '하단 탭' })).not.toBeInTheDocument();
  });
});

describe('라우트 골격 (관리자 웹)', () => {
  it('관리자 화면은 열린다', async () => {
    setSessionScenario(admin);
    const { router } = renderWithProviders({ route: paths.entry, target: 'admin-web' });
    expect(await screen.findByRole('heading', { name: /^관리자 홈$/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.admin.home);
  });

  it('관리자 하위 화면도 등록되어 있다', async () => {
    setSessionScenario(admin);
    renderWithProviders({ route: paths.admin.certification(MSW_ADMIN_CERTIFICATION_IDS.pending), target: 'admin-web' });
    expect(await screen.findByRole('heading', { name: /^테스트10$/ })).toBeInTheDocument();
  });

  it('사용자 화면은 등록되지 않아 로그인으로 간다', async () => {
    const { router } = renderWithProviders({ route: paths.home, target: 'admin-web' });
    expect(await screen.findByRole('heading', { name: screenHeading('ON-01') })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.login);
  });
});
