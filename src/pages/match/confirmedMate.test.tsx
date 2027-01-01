import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { setMswConfirmedOnly } from '@test/msw/handlers/roommate';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { server } from '@test/msw/server';
import { renderWithProviders } from '@test/renderWithProviders';

// 이슈 #155: 추천 자격이 끝나도 확정 관계는 이름과 확정 상태만으로 계속 보인다.
const MATE = 'mate-prev-3';

describe('확정 관계만 남은 상대', () => {
  it.each(['uncertified', 'pending'] as const)('%s 회원도 매칭 탭에서 확정 상대를 보고, 새 추천은 받을 수 없다', async (session) => {
    setSessionScenario({ session });
    setMswConfirmedOnly({ withdrawn: false });
    renderWithProviders({ route: paths.match });

    const row = await screen.findByRole('button', { name: /확정상대/ });
    expect(row).toHaveTextContent('룸메이트 확정');
    expect(row).not.toHaveTextContent('%');
    expect(within(row).queryByRole('img')).not.toBeInTheDocument();
    expect(row.querySelector('img')).toBeNull();
    expect(screen.queryByRole('button', { name: '오늘의 추천 받기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '기숙사 인증하기' }) !== null).toBe(session === 'uncertified');
  });

  it('프로필에는 확정 상태만 보이고 궁합·탭·거절 버튼이 없다', async () => {
    setSessionScenario({ session: 'uncertified' });
    setMswConfirmedOnly({ withdrawn: false });
    renderWithProviders({ route: paths.mateProfile(MATE) });

    expect(await screen.findByRole('heading', { name: '확정상대' })).toBeInTheDocument();
    expect(screen.getByText('룸메이트 확정')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '거절하기' })).not.toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });

  it('탈퇴한 상대는 오늘 추천일이어도 추천 카드로 보이지 않고, 신고·차단도 없다', async () => {
    setSessionScenario({ session: 'certified' });
    setMswConfirmedOnly({ withdrawn: true });
    const { router } = renderWithProviders({ route: paths.match });

    expect(await screen.findByRole('button', { name: /탈퇴한 사용자/ })).toBeInTheDocument();
    expect(screen.queryByText('눌러서 확인하기')).not.toBeInTheDocument();

    await act(() => router.navigate(paths.mateProfile(MATE)));
    expect(await screen.findByText('룸메이트로 확정했던 상대가 탈퇴했어요.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '차단하기' })).not.toBeInTheDocument();
  });

  it('차단하면 목록을 다시 받지 못해도 확정 카드가 남지 않는다', async () => {
    const user = userEvent.setup();
    setSessionScenario({ session: 'certified' });
    setMswConfirmedOnly({ withdrawn: false });
    const { router } = renderWithProviders({ route: paths.match });
    await user.click(await screen.findByRole('button', { name: /확정상대/ }));
    await user.click(await screen.findByRole('button', { name: '차단하기' }));
    server.use(http.get('*/api/matching/status', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^차단/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe(paths.match));
    await waitFor(() => expect(screen.queryByRole('button', { name: /확정상대/ })).not.toBeInTheDocument());
  });
});
