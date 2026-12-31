import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { createServerNoticeFixtures, resetDormMock } from '@test/msw/handlers/dorm';
import { fail } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { DormHomeView } from './DormHomeView';

const today = new Date(2026, 10, 17);

function renderHome(roomLabel?: string, hasUnreadNotifications?: boolean) {
  return renderWithQuery([
    { path: paths.home, element: <DormHomeView today={today} roomLabel={roomLabel} hasUnreadNotifications={hasUnreadNotifications} /> },
    { path: paths.notifications, element: <h1>알림 목록</h1> },
    { path: paths.notices, element: <h1>전체 공지</h1> },
  ], paths.home);
}

describe('DormHomeView', () => {
  beforeEach(() => resetDormMock(createServerNoticeFixtures(today)));
  afterEach(() => vi.restoreAllMocks());

  it('초안 순서대로 헤더·호실·최신 공지·공지 목록·일정을 보여준다', async () => {
    renderHome('512호');
    expect(await screen.findByRole('button', { name: /^최신 공지: 2학기 룸메이트 신청 마감 안내/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '이룸매이트' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '채팅' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '알림' })).toBeInTheDocument();
    expect(screen.getByText('512호')).toBeInTheDocument();
    const notices = screen.getByRole('region', { name: '기숙사 공지' });
    expect(within(notices).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('heading', { name: '기숙사 일정' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2026년 11월' })).toBeInTheDocument();
  });

  it('전체보기를 누르면 전체 공지로 간다', async () => {
    renderHome();
    await userEvent.click(screen.getByRole('button', { name: '전체보기' }));
    expect(await screen.findByRole('heading', { name: '전체 공지' })).toBeInTheDocument();
  });

  it('호실을 모르면 호실 없이 생활관만 보여준다', () => {
    renderHome();
    expect(screen.getByText('생활관')).toBeInTheDocument();
    expect(screen.queryByText(/\d+호$/)).not.toBeInTheDocument();
  });

  it('오늘 일정이 없으면 다음 일정을 안내한다', async () => {
    renderHome();
    expect(screen.getByRole('heading', { name: '11월 17일 오늘' })).toBeInTheDocument();
    expect(screen.getByText('일정을 불러오는 중이에요')).toBeInTheDocument();
    expect(await screen.findByText('다음 일정 11/20 동계 잔류 신청 시작')).toBeInTheDocument();
  });

  it('날짜를 고르면 그날 일정을 보여준다', async () => {
    renderHome();
    await userEvent.click(await screen.findByRole('button', { name: '11월 20일, 일정 1개' }));
    expect(screen.getByText('11월 20일')).toBeInTheDocument();
    expect(screen.getByText('동계 잔류 신청 시작')).toBeInTheDocument();
    expect(screen.getByText('~12/4')).toBeInTheDocument();
    expect(screen.getByText('앱에서 신청')).toBeInTheDocument();
  });

  it('달을 옮겨도 고른 날짜는 그대로다', async () => {
    renderHome();
    await userEvent.click(screen.getByRole('button', { name: '이전 달' }));
    expect(screen.getByRole('heading', { name: '2026년 10월' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '11월 17일 오늘' })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: '10월 30일, 일정 1개' }));
    expect(screen.getByText('가을 야식 파티')).toBeInTheDocument();
    expect(screen.getByText('19:00')).toBeInTheDocument();
    expect(screen.getByText('생활관 라운지')).toBeInTheDocument();
  });

  it('달을 넘기면 그달 일정을 서버에서 받는다', async () => {
    const ranges: string[] = [];
    server.events.on('request:start', ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/api/dormitory-schedules')) ranges.push(`${url.searchParams.get('from')}~${url.searchParams.get('to')}`);
    });
    renderHome();
    await screen.findByRole('button', { name: '11월 20일, 일정 1개' });
    await userEvent.click(screen.getByRole('button', { name: '다음 달' }));
    expect(await screen.findByRole('heading', { name: '2026년 12월' })).toBeInTheDocument();

    await waitFor(() => expect(ranges).toEqual(['2026-11-01~2026-12-01', '2026-12-01~2027-01-01']));
    server.events.removeAllListeners('request:start');
  });

  it('일정을 못 불러오면 안내한다', async () => {
    server.use(http.get('*/api/dormitory-schedules', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderHome();
    expect(await screen.findByText('일정을 불러오지 못했어요')).toBeInTheDocument();
  });

  it('서버 공지는 최근 3일 안이면 새 공지로, 게시일과 함께 보여주고 [생활관] 말머리·출처는 뺀다', async () => {
    renderHome();
    const notices = screen.getByRole('region', { name: '기숙사 공지' });
    await waitFor(() => expect(within(notices).getAllByRole('listitem')).toHaveLength(5));
    expect(within(notices).getAllByText('NEW')).toHaveLength(2);
    expect(within(notices).getByText('11.17')).toBeInTheDocument();
    expect(within(notices).queryByText('생활관 홈페이지')).not.toBeInTheDocument();
    expect(screen.queryByText(/\[생활관\]/)).not.toBeInTheDocument();
  });

  it('새로고침하면 서버에서 다시 받고 완료 안내를 띄운다', async () => {
    renderHome();
    await screen.findByRole('button', { name: /^최신 공지:/ });
    resetDormMock([{ id: 200, title: '방금 올라온 공지', publishedAt: '2026-11-17', url: 'https://dormitory.uos.ac.kr/notice/200' }]);
    await userEvent.click(screen.getByRole('button', { name: '공지 새로고침' }));
    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('최신 공지를 불러왔어요');
    expect(toast).toHaveClass('bg-primary');
    expect(screen.getByRole('button', { name: /^최신 공지: 방금 올라온 공지/ })).toBeInTheDocument();
  });

  it('공지를 누르면 원문 주소를 연다', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderHome();
    await userEvent.click(await screen.findByRole('button', { name: /^최신 공지:/ }));
    expect(screen.getByRole('status')).toHaveTextContent('원문 페이지로 이동해요');
    expect(screen.getByRole('status')).toHaveClass('bg-glass-dark');
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://dormitory.uos.ac.kr/notice/100', '_blank', 'noopener,noreferrer'));
  });

  it('공지를 불러오지 못하면 카드 안에 알린다', async () => {
    server.use(http.get('*/api/notices', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderHome();
    expect(await screen.findByText('공지를 불러오지 못했어요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^최신 공지:/ })).not.toBeInTheDocument();
  });

  it('안 읽은 알림이 있을 때만 종에 점을 단다', async () => {
    const { unmount } = renderHome(undefined, true);
    expect(screen.getByText('안 읽은 알림 있음')).toBeInTheDocument();
    unmount();
    renderHome(undefined, false);
    expect(screen.queryByText('안 읽은 알림 있음')).not.toBeInTheDocument();
  });

  it('알림 버튼은 알림 목록으로 이동한다', async () => {
    const { router } = renderHome();
    await userEvent.click(screen.getByRole('button', { name: '알림' }));
    expect(router.state.location.pathname).toBe(paths.notifications);
  });
});
