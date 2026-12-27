import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths, routePatterns } from '@app/router/paths';
import { mockRecruitmentId } from '@test/msw/fixtures/recruitmentId';
import { fail, ok } from '@test/msw/handlers/envelope';
import { createServerNotificationFixtures, resetNotificationMock } from '@test/msw/handlers/notification';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { NotificationListView } from './NotificationListView';

const now = new Date(2026, 10, 21, 14, 0);
const icons = { back: <svg />, mate: (kind: string) => <svg data-mate-kind={kind} /> };

function renderList() {
  return renderWithQuery([
    { path: paths.notifications, element: <NotificationListView icons={icons} now={now} /> },
    { path: paths.notificationSettings, element: <h1>설정 화면</h1> },
    { path: routePatterns.mateProfile, element: <h1>프로필 화면</h1> },
    { path: paths.mate, element: <h1>매이트 화면</h1> },
  ], paths.notifications);
}

describe('NotificationListView', () => {
  beforeEach(() => resetNotificationMock(createServerNotificationFixtures(now)));

  it('서버 알림을 오늘·이전으로 나눠 시안의 문구와 시간을 보여준다', async () => {
    renderList();
    expect(screen.getByRole('heading', { level: 1, name: '알림' })).toBeInTheDocument();
    const today = await screen.findByRole('region', { name: '오늘' });
    expect(within(today).getAllByRole('article')).toHaveLength(2);
    expect(within(today).getByText('1시간 전')).toBeInTheDocument();
    expect(within(today).getAllByText('읽지 않음')).toHaveLength(2);
    const earlier = screen.getByRole('region', { name: '이전' });
    expect(within(earlier).getByText('생활관 공지')).toBeInTheDocument();
    expect(within(earlier).getByText('어제')).toBeInTheDocument();
    expect(within(earlier).queryByText('읽지 않음')).not.toBeInTheDocument();
  });

  it('분류 칩을 누르면 그 분류만 보여준다(서버의 모집 알림은 매이트로 묶는다)', async () => {
    renderList();
    await screen.findByRole('region', { name: '오늘' });
    const mate = screen.getByRole('button', { name: '매이트' });
    await userEvent.click(mate);
    expect(mate).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('모집이 마감됐어요')).toBeInTheDocument();
    expect(screen.queryByText('새 매칭 요청이 왔어요')).not.toBeInTheDocument();
  });

  it('채팅 알림은 두지 않고, 생활관 공지는 건물 아이콘을 쓴다', async () => {
    resetNotificationMock([
      ...createServerNotificationFixtures(now),
      { id: 9, category: 'CHAT', type: 'CHAT_MESSAGE', title: '새 메시지', body: '안녕하세요', targetType: 'CHAT_ROOM', targetId: '1', createdAt: '2026-11-21T13:30:00', readAt: null },
    ]);
    renderList();
    await screen.findByRole('region', { name: '오늘' });
    expect(screen.queryByText('새 메시지')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '채팅' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-mate-kind]')).toHaveLength(3);
    expect(document.querySelector('[data-brand-icon="office"]')).not.toBeNull();
  });

  it('톱니바퀴는 알림 설정으로, 프로필 보기는 메이트 프로필로, 모집 글 보기는 매이트로 이동한다', async () => {
    const { router } = renderList();
    await userEvent.click(await screen.findByRole('button', { name: '프로필 보기' }));
    expect(router.state.location.pathname).toBe(paths.mateProfile('7'));
    await router.navigate(paths.notifications);
    await userEvent.click((await screen.findAllByRole('button', { name: '모집 글 보기' }))[0]!);
    expect(`${router.state.location.pathname}${router.state.location.search}`).toBe(paths.matePost(mockRecruitmentId(101)));
    await router.navigate(paths.notifications);
    await userEvent.click(await screen.findByRole('button', { name: '알림 설정' }));
    expect(router.state.location.pathname).toBe(paths.notificationSettings);
  });

  it('본 알림은 서버에 읽음으로 알리고, 이번에는 점을 그대로 둔다', async () => {
    const read: string[] = [];
    server.use(http.patch('*/api/notifications/:id/read', ({ params }) => {
      read.push(String(params.id));
      return ok(null);
    }));
    renderList();
    await screen.findByRole('region', { name: '오늘' });
    await waitFor(() => expect(read.sort()).toEqual(['1', '2']));
    expect(screen.getAllByText('읽지 않음')).toHaveLength(2);
  });

  it('다음 쪽이 있으면 더 보기로 이어서 불러온다', async () => {
    const many = Array.from({ length: 25 }, (_, index) => ({
      ...createServerNotificationFixtures(now)[2]!,
      id: 100 + index,
      title: `공지 ${index + 1}`,
      createdAt: `2026-11-1${index < 10 ? 9 : 8}T${String(10 + (index % 10)).padStart(2, '0')}:00:00`,
    }));
    resetNotificationMock(many);
    renderList();
    await screen.findByRole('region', { name: '이전' });
    expect(screen.getAllByRole('article')).toHaveLength(20);
    await userEvent.click(screen.getByRole('button', { name: '이전 알림 더 보기' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(25));
    expect(screen.queryByRole('button', { name: '이전 알림 더 보기' })).not.toBeInTheDocument();
  });

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/notifications', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderList();
    expect(await screen.findByText('알림을 불러오지 못했어요')).toBeInTheDocument();
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('region', { name: '오늘' })).toBeInTheDocument();
  });

  it('알림이 없으면 빈 화면을 보여준다', async () => {
    resetNotificationMock([]);
    renderList();
    expect(await screen.findByText('받은 알림이 없어요')).toBeInTheDocument();
  });
});
