import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { getMswAnnouncements } from '@test/msw/handlers/adminOperations';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';
import { renderWithProviders } from '@test/renderWithProviders';

beforeAll(() => import('./AdminAnnouncementPage'));

// 발송 API로 보낸 requestId(실패한 요청 포함)
const sentIds: string[] = [];

beforeEach(() => {
  setSessionScenario({ session: 'admin' });
  sentIds.length = 0;
  server.events.on('request:start', async ({ request }) => {
    if (request.method !== 'POST' || !request.url.endsWith('/api/admin/notifications')) return;
    sentIds.push((JSON.parse(await request.clone().text()) as { requestId: string }).requestId);
  });
});

afterEach(() => void server.events.removeAllListeners('request:start'));

type User = ReturnType<typeof userEvent.setup>;

const write = async (user: User, title: string, body: string) => {
  await user.type(await screen.findByLabelText('제목'), title);
  await user.type(screen.getByLabelText('내용'), body);
};

const confirmDialog = () => screen.findByRole('alertdialog', { name: '공지를 보낼까요?' });

describe('AD-10 공지 알림 발송', () => {
  it('빈 칸으로 보내면 보내지 않고 알린다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.announcement });
    await user.click(await screen.findByRole('button', { name: '보내기' }));
    expect(screen.getByText('제목을 적어 주세요')).toBeInTheDocument();
    expect(screen.getByText('내용을 적어 주세요')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('전체에게 보내면 확인 뒤 접수되고 빈 칸으로 돌아간다', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders({ route: paths.admin.announcement });
    await write(user, '  점검 안내 ', '오늘 밤 12시에 점검이 있어요.');
    expect(screen.getByText('18/500')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '보내기' }));
    const dialog = await confirmDialog();
    expect(dialog).toHaveTextContent('가입한 사용자 모두에게 보내요.');
    expect(dialog).toHaveTextContent('점검 안내');
    await user.click(within(dialog).getByRole('button', { name: '보내기' }));

    expect(await screen.findByText('공지를 보냈어요. 알림은 차례로 도착해요')).toBeInTheDocument();
    expect(getMswAnnouncements()).toEqual([
      { requestId: sentIds[0], audience: 'ALL', recipientIds: [], title: '점검 안내', body: '오늘 밤 12시에 점검이 있어요.' },
    ]);
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.getByLabelText('제목')).toHaveValue('');
  });

  it('고른 사용자에게 보내면 쪽을 넘겨도 체크가 남고, 체크한 사용자만 실린다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.announcement });
    await write(user, '방 배정 안내', '배정 결과를 확인해 주세요.');
    await user.click(screen.getByRole('radio', { name: '고른 사용자' }));
    await user.click(screen.getByRole('button', { name: '보내기' }));
    expect(await screen.findByText('받을 사용자를 골라 주세요')).toBeInTheDocument();

    const picker = screen.getByRole('region', { name: '받을 사용자' });
    const firstPage = await within(picker).findAllByRole('checkbox');
    const [a, b] = firstPage.map((box) => box.getAttribute('aria-label'));
    await user.click(firstPage[0]!);
    await user.click(firstPage[1]!);
    await user.click(within(picker).getByRole('button', { name: '다음' }));
    await within(picker).findByText('2 / 3쪽');
    const c = within(picker).getAllByRole('checkbox')[0]!;
    const cName = c.getAttribute('aria-label');
    await user.click(c);
    await user.click(within(picker).getByRole('button', { name: '이전' }));
    await within(picker).findByText('1 / 3쪽');
    expect(within(picker).getByRole('checkbox', { name: a! })).toBeChecked();
    expect(within(picker).getByRole('checkbox', { name: b! })).toBeChecked();
    expect(within(picker).getByText('3명 고름')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '보내기' }));
    const dialog = await confirmDialog();
    expect(dialog).toHaveTextContent('고른 사용자 3명에게 보내요.');
    await user.click(within(dialog).getByRole('button', { name: '보내기' }));
    await screen.findByText('공지를 보냈어요. 알림은 차례로 도착해요');
    expect(getMswAnnouncements()[0]?.recipientIds).toHaveLength(3);
    expect(new Set([a, b, cName]).size).toBe(3);
  });

  it('모두 빼기를 누르면 고른 사용자가 없어진다', async () => {
    const user = userEvent.setup();
    renderWithProviders({ route: paths.admin.announcement });
    await user.click(await screen.findByRole('radio', { name: '고른 사용자' }));
    const picker = screen.getByRole('region', { name: '받을 사용자' });
    await user.click((await within(picker).findAllByRole('checkbox'))[0]!);
    expect(within(picker).getByText('1명 고름')).toBeInTheDocument();
    await user.click(within(picker).getByRole('button', { name: '모두 빼기' }));
    expect(within(picker).getByText('0명 고름')).toBeInTheDocument();
    expect(within(picker).getAllByRole('checkbox').filter((box) => (box as HTMLInputElement).checked)).toEqual([]);
  });

  it('실패하면 알리고, 다시 보내면 같은 requestId로 한 번만 접수된다', async () => {
    const user = userEvent.setup();
    server.use(http.post('*/api/admin/notifications', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), { once: true }));
    renderWithProviders({ route: paths.admin.announcement });
    await write(user, '점검 안내', '점검이 있어요.');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    const dialog = await confirmDialog();
    await user.click(within(dialog).getByRole('button', { name: '보내기' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('보내지 못했어요. 다시 보내도 두 번 나가지 않아요');

    await user.click(within(dialog).getByRole('button', { name: '다시 보내기' }));
    expect(await screen.findByText('공지를 보냈어요. 알림은 차례로 도착해요')).toBeInTheDocument();
    expect(sentIds).toHaveLength(2);
    expect(sentIds[1]).toBe(sentIds[0]);
    expect(getMswAnnouncements()).toHaveLength(1);
  });

  it('실패 뒤 내용을 바꾸면 새 requestId로 보낸다', async () => {
    const user = userEvent.setup();
    server.use(http.post('*/api/admin/notifications', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류'), { once: true }));
    renderWithProviders({ route: paths.admin.announcement });
    await write(user, '점검 안내', '점검이 있어요.');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await user.click(within(await confirmDialog()).getByRole('button', { name: '보내기' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());

    await user.type(screen.getByLabelText('제목'), ' (수정)');
    await user.click(screen.getByRole('button', { name: '보내기' }));
    await user.click(within(await confirmDialog()).getByRole('button', { name: '보내기' }));
    await screen.findByText('공지를 보냈어요. 알림은 차례로 도착해요');
    expect(sentIds[1]).not.toBe(sentIds[0]);
    expect(getMswAnnouncements()[0]?.title).toBe('점검 안내 (수정)');
  });
});
