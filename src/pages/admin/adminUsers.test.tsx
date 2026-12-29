import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { MSW_ADMIN_BANNED_USER_ID, MSW_ADMIN_USER_COUNT, MSW_ADMIN_WITHDRAWN_USER_ID } from '@test/msw/fixtures/admin';
import { mswUserId } from '@test/msw/fixtures/session';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(async () => {
  await Promise.all([import('./AdminUsersPage'), import('./AdminUserDetailPage')]);
});

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
});

const userRows = () => within(screen.getByRole('region', { name: '목록' })).getAllByRole('button', { name: /^테스트|^관리자/ });

describe('AD-02 가입 사용자 목록', () => {
  it('최근 가입순 20명과 전체 수를 보여 주고, 다음 쪽으로 넘긴다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.users });
    expect(await screen.findByText(`${MSW_ADMIN_USER_COUNT}명`)).toBeInTheDocument();
    expect(userRows()).toHaveLength(20);
    expect(userRows()[0]).toHaveAccessibleName(/^테스트45/);
    expect(screen.getByText('1 / 3쪽')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '다음' }));
    await waitFor(() => expect(router.state.location.search).toBe('?page=2'));
    expect(await screen.findByText('2 / 3쪽')).toBeInTheDocument();
    await waitFor(() => expect(userRows()[0]).toHaveAccessibleName(/^테스트25/));
  });

  it('주소의 쪽 번호로 연다', async () => {
    renderWithProviders({ route: `${paths.admin.users}?page=3` });
    expect(await screen.findByText('3 / 3쪽')).toBeInTheDocument();
    expect(userRows()).toHaveLength(MSW_ADMIN_USER_COUNT - 40);
  });

  it('줄을 누르면 쪽 번호를 유지한 채 상세가 열린다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: `${paths.admin.users}?page=2` });
    await user.click(await screen.findByRole('button', { name: /^테스트25/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(paths.admin.user('msw-member-25')));
    expect(router.state.location.search).toBe('?page=2');
    expect(await screen.findByRole('heading', { name: '테스트25' })).toBeInTheDocument();
  });

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/admin/users', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderWithProviders({ route: paths.admin.users });
    expect(await screen.findByText('사용자 목록을 불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});

describe('AD-03 사용자 상세', () => {
  it('전화번호·학번 등 상세 정보를 보여 준다', async () => {
    renderWithProviders({ route: paths.admin.user('msw-member-12') });
    const detail = await screen.findByRole('region', { name: '상세' });
    expect(await within(detail).findByText('010-0000-0012')).toBeInTheDocument();
    expect(within(detail).getByText('2026000012')).toBeInTheDocument();
    expect(within(detail).getByText('인증 완료')).toBeInTheDocument();
  });

  it('사유를 적어 정지하면 상태가 정지로 바뀌고 해제 단추가 보인다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.user('msw-member-12') });
    await user.click(await screen.findByRole('button', { name: '계정 정지' }));
    await waitFor(() => expect(router.state.location.search).toBe('?sheet=ban'));
    const sheet = await screen.findByRole('dialog', { name: '테스트12 계정을 정지할까요?' });

    const banRequests: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'PATCH') banRequests.push(new URL(request.url).pathname);
    });
    await user.click(within(sheet).getByRole('button', { name: '정지하기' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('정지 사유를 적어 주세요');
    // 사유가 비어 있으면 서버에 보내지 않는다.
    expect(banRequests).toEqual([]);

    await user.type(within(sheet).getByLabelText('정지 사유'), '욕설 반복');
    await user.click(within(sheet).getByRole('button', { name: '정지하기' }));
    expect(await screen.findByText('계정을 정지했어요')).toBeInTheDocument();
    expect(banRequests).toEqual(['/api/admin/users/msw-member-12/ban']);
    server.events.removeAllListeners('request:start');
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(await screen.findByRole('button', { name: '정지 해제' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '계정 정지' })).not.toBeInTheDocument();
  });

  it('정지된 계정은 확인 뒤 해제한다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.user(MSW_ADMIN_BANNED_USER_ID) });
    await user.click(await screen.findByRole('button', { name: '정지 해제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '정지를 해제할까요?' });
    await user.click(within(dialog).getByRole('button', { name: '해제하기' }));
    expect(await screen.findByText('정지를 해제했어요')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '계정 정지' })).toBeInTheDocument();
  });

  it('서버가 정지를 거절하면 시트에 이유를 보여 준다', async () => {
    const user = userEvent.setup();
    server.use(http.patch('*/api/admin/users/:userId/ban', () => fail(403, 'FORBIDDEN', '탈퇴한 계정')));
    renderWithProviders({ route: paths.admin.user('msw-member-12') });
    await user.click(await screen.findByRole('button', { name: '계정 정지' }));
    const sheet = await screen.findByRole('dialog', { name: '테스트12 계정을 정지할까요?' });
    await user.type(within(sheet).getByLabelText('정지 사유'), '욕설 반복');
    await user.click(within(sheet).getByRole('button', { name: '정지하기' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('탈퇴한 계정은 정지할 수 없어요');
  });

  it('탈퇴한 계정과 내 계정에는 정지 단추가 없다', async () => {
    const { unmount } = renderWithProviders({ route: paths.admin.user(MSW_ADMIN_WITHDRAWN_USER_ID) });
    expect(await screen.findByText('탈퇴한 계정은 정지하거나 해제할 수 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '계정 정지' })).not.toBeInTheDocument();
    unmount();

    renderWithProviders({ route: paths.admin.user(mswUserId) });
    expect(await screen.findByRole('heading', { name: '관리자' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '계정 정지' })).not.toBeInTheDocument();
  });
});
