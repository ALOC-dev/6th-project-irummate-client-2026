import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail, ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./AdminMonitoringPage'), import('./AdminHomePage')]);
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
});

// 카드 하나(이름·값 짝)의 값
const metric = (section: string, label: string) => {
  const term = within(screen.getByRole('region', { name: section })).getByText(label, { selector: 'dt' });
  return term.nextElementSibling?.textContent;
};

describe('AD-05 지표', () => {
  it('매칭·채팅 수치와 갱신 시각을 보여 준다', async () => {
    renderWithProviders({ route: paths.admin.monitoring });
    expect(await screen.findByText('2026.12.29 09:00 기준')).toBeInTheDocument();
    expect(metric('매칭', '보낸 하트')).toBe('128');
    expect(metric('매칭', '최종 확정')).toBe('18');
    expect(metric('채팅', '전체 메시지')).toBe('2,310');
    expect(metric('채팅', '오늘 메시지')).toBe('87');
  });

  it('사용자별 수치를 표로 보여 준다', async () => {
    renderWithProviders({ route: paths.admin.monitoring });
    const table = await screen.findByRole('table', { name: '사용자별 매칭·채팅 수치' });
    const row = within(table).getByRole('row', { name: /^테스트11 \(닉네임11\)/ });
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['8', '6', '3', '1', '2', '확정']);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
  });

  it('새로 고침하면 다시 센 수치를 보여 준다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.monitoring });
    await screen.findByText('2026.12.29 09:00 기준');
    server.use(
      http.get('*/api/admin/monitoring/summary', () =>
        ok({
          matching: { heartSent: 130, heartMatched: 42, confirmPending: 6, finalConfirmed: 18, closed: 9 },
          chat: { totalRooms: 64, openRooms: 51, closedRooms: 13, totalMessages: 2311, messagesToday: 88 },
          updatedAt: '2026-12-29T09:10:00',
        }),
      ),
    );
    await user.click(screen.getByRole('button', { name: '새로 고침' }));
    expect(await screen.findByText('2026.12.29 09:10 기준')).toBeInTheDocument();
    expect(metric('매칭', '보낸 하트')).toBe('130');
  });

  it('요약을 못 불러와도 사용자별 표는 보인다', async () => {
    server.use(http.get('*/api/admin/monitoring/summary', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithProviders({ route: paths.admin.monitoring });
    expect(await screen.findByText('지표를 불러오지 못했어요')).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: '사용자별 매칭·채팅 수치' })).toBeInTheDocument();
  });

  it('이용 중인 사용자가 없으면 안내한다', async () => {
    server.use(http.get('*/api/admin/monitoring/users', () => ok({ users: [] })));
    renderWithProviders({ route: paths.admin.monitoring });
    expect(await screen.findByText('이용 중인 사용자가 없어요')).toBeInTheDocument();
  });
});

describe('AD-01 관리자 홈 요약', () => {
  it('인증 대기 건수와 지표 요약을 보여 주고, 누르면 그 화면으로 간다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.home });
    const todo = await screen.findByRole('region', { name: '처리할 일' });
    const pending = await within(todo).findByRole('button', { name: /^기숙사 인증 대기\s*3건$/ });
    const metrics = screen.getByRole('region', { name: '지표 요약' });
    expect(
      await within(metrics).findByRole('button', { name: /^매칭·채팅 지표\s*최종 확정 18건 · 오늘 메시지 87개$/ }),
    ).toBeInTheDocument();

    await user.click(pending);
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.certifications));
  });

  it('건수를 못 불러오면 -로 두고 줄은 그대로 누를 수 있다', async () => {
    server.use(http.get('*/api/admin/certifications', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithProviders({ route: paths.admin.home });
    const todo = await screen.findByRole('region', { name: '처리할 일' });
    expect(await within(todo).findByRole('button', { name: /^기숙사 인증 대기\s*-$/ })).toBeInTheDocument();
  });
});
