import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { setSessionScenario, type SessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';
import { screenHeading } from '@test/screenHeading';

const slow = { timeout: 5000 };
const WITHDRAW = { name: '회원탈퇴' };
const SHEET = { name: '회원탈퇴를 신청할까요?' };

const stages: [string, SessionScenario, string][] = [
  ['만 14세 확인', { session: 'certified', ageConfirmed: false }, paths.onboarding.age],
  ['약관 재동의', { session: 'onboarding', stage: 'terms' }, paths.onboarding.terms],
  ['기본 정보', { session: 'onboarding', stage: 'profile' }, paths.onboarding.profile],
  ['기숙사 인증', { session: 'onboarding', stage: 'certification' }, paths.onboarding.certification],
  ['닉네임', { session: 'onboarding', stage: 'nickname' }, paths.onboarding.nickname],
];

function start(scenario: SessionScenario, route: string = paths.entry) {
  setSessionScenario(scenario);
  return { ...renderWithProviders({ route }), user: userEvent.setup() };
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('irummate.proofExampleSeen', 'true');
});

describe('가입 중 회원탈퇴', () => {
  it.each(stages)('%s 단계에서 탈퇴하면 로그인 화면으로 간다', async (_name, scenario, path) => {
    let requests = 0;
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE' && request.url.endsWith('/api/users/me')) requests += 1;
    });
    const { user, router } = start(scenario);
    await user.click(await screen.findByRole('button', WITHDRAW, slow));
    expect(router.state.location.pathname).toBe(path);
    expect(router.state.location.search).toBe('?confirm=withdraw');
    expect(requests).toBe(0);

    await user.click(within(await screen.findByRole('dialog', SHEET)).getByRole('button', { name: '회원탈퇴' }));

    await screen.findByRole('heading', { name: screenHeading('ON-01') }, slow);
    expect(router.state.location.pathname).toBe(paths.login);
    expect(requests).toBe(1);
    server.events.removeAllListeners('request:start');
  });

  it('취소하면 시트만 닫히고 쓰던 입력이 남는다', async () => {
    const { user, router } = start({ session: 'onboarding', stage: 'nickname' });
    const input = await screen.findByRole('textbox', {}, slow);
    await user.type(input, '이루매');
    await user.click(screen.getByRole('button', WITHDRAW));
    await user.click(within(await screen.findByRole('dialog', SHEET)).getByRole('button', { name: '취소' }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(router.state.location.pathname).toBe(paths.onboarding.nickname);
    expect(screen.getByRole('textbox')).toHaveValue('이루매');
  });

  it('실패하면 알리고 로그인 상태로 가입 화면에 머문다', async () => {
    server.use(http.delete('*/api/users/me', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const { user, router } = start({ session: 'onboarding', stage: 'nickname' });
    await user.click(await screen.findByRole('button', WITHDRAW, slow));
    await user.click(within(await screen.findByRole('dialog', SHEET)).getByRole('button', { name: '회원탈퇴' }));

    expect(await screen.findByText('탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(paths.onboarding.nickname);
  });

  it('닉네임을 저장하는 중에는 탈퇴를 누를 수 없다', async () => {
    server.use(http.patch('*/api/users/me', () => new Promise<never>(() => {})));
    const { user } = start({ session: 'onboarding', stage: 'nickname' });
    await user.type(await screen.findByRole('textbox', {}, slow), '이루매');
    await user.click(screen.getByRole('button', { name: '다음' }));
    await user.click(await screen.findByRole('button', { name: '좋아요' }));

    await waitFor(() => expect(screen.getByRole('button', WITHDRAW)).toBeDisabled());
  });

  it('소개 화면에는 두지 않는다(다음 기본 정보 화면에 있음)', async () => {
    start({ session: 'onboarding', stage: 'intro' });

    expect(await screen.findByRole('button', { name: '건너뛰기' }, slow)).toBeInTheDocument();
    expect(screen.queryByRole('button', WITHDRAW)).not.toBeInTheDocument();
  });

  it('가입을 마친 뒤 여는 인증 화면에는 두지 않는다(MY에 있음)', async () => {
    start({ session: 'uncertified' }, paths.onboarding.certification);

    expect(await screen.findByRole('button', { name: /앨범에서 선택/ }, slow)).toBeInTheDocument();
    expect(screen.queryByRole('button', WITHDRAW)).not.toBeInTheDocument();
  });
});
