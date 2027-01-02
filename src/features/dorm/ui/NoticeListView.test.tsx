import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { externalBrowser } from '@shared/platform';
import { createServerNoticeFixtures, resetDormMock, type ServerNotice } from '@test/msw/handlers/dorm';
import { fail, ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { NoticeListView } from './NoticeListView';

const today = new Date(2026, 10, 17);
const many = (count: number): ServerNotice[] => Array.from({ length: count }, (_, index) => ({
  id: index + 1, title: `공지 ${index + 1}`, publishedAt: '2025-12-31', url: `https://dormitory.uos.ac.kr/notice/${index + 1}`,
}));

function renderList() {
  return renderWithQuery([
    { path: paths.notices, element: <NoticeListView backIcon={<svg />} today={today} /> },
    { path: paths.home, element: <h1>홈 화면</h1> },
  ], paths.notices);
}

describe('NoticeListView', () => {
  beforeEach(() => resetDormMock(createServerNoticeFixtures(today)));
  afterEach(() => vi.restoreAllMocks());

  it('홈에서 잘리는 공지까지 홈과 같은 한 줄 형식으로 모두 보여준다', async () => {
    renderList();
    expect(await screen.findAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText('동계 잔류 신청 안내')).toBeInTheDocument();
    expect(screen.getByText('11.07')).toBeInTheDocument();
    expect(screen.getAllByText('NEW')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: '이전 공지 더 보기' })).not.toBeInTheDocument();
  });

  it('공지를 누르면 원문을 연다', async () => {
    const open = vi.spyOn(externalBrowser, 'open').mockResolvedValue(undefined);
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: /동계 잔류 신청 안내/ }));
    expect(open).toHaveBeenCalledWith('https://dormitory.uos.ac.kr/notice/95');
    expect(screen.getByRole('status')).toHaveTextContent('원문 페이지로 이동해요');
  });

  it('다음 쪽을 이어 불러오고, 그 사이 새 공지가 올라와도 같은 글을 두 번 보이지 않는다', async () => {
    resetDormMock(many(25));
    renderList();
    expect(await screen.findAllByRole('listitem')).toHaveLength(20);
    expect(screen.getAllByText('2025.12.31')).toHaveLength(20);
    // 새 공지 1건이 맨 앞에 끼면 둘째 쪽이 한 칸 밀려 첫 쪽의 마지막 글이 다시 온다.
    resetDormMock([...many(25), { id: 99, title: '새 공지', publishedAt: '2026-11-17', url: 'https://dormitory.uos.ac.kr/notice/99' }]);
    await userEvent.click(screen.getByRole('button', { name: '이전 공지 더 보기' }));
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(25));
    expect(screen.queryByRole('button', { name: '이전 공지 더 보기' })).not.toBeInTheDocument();
  });

  it('다음 쪽을 못 받으면 받은 공지는 그대로 두고 알린다', async () => {
    resetDormMock(many(25));
    renderList();
    await screen.findAllByRole('listitem');
    server.use(http.get('*/api/notices', () => fail(400, 'INVALID_INPUT', '잘못된 요청')));
    await userEvent.click(screen.getByRole('button', { name: '이전 공지 더 보기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('공지를 더 불러오지 못했어요');
    expect(screen.getAllByRole('listitem')).toHaveLength(20);
  });

  it('불러오지 못하면 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/notices', () => fail(400, 'INVALID_INPUT', '잘못된 요청')));
    renderList();
    expect(await screen.findByText('공지를 불러오지 못했어요')).toBeInTheDocument();
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findAllByRole('listitem')).toHaveLength(6);
  });

  it('공지가 없으면 빈 화면을, 뒤로를 누르면 홈을 보여준다', async () => {
    server.use(http.get('*/api/notices', () => ok({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })));
    renderList();
    expect(await screen.findByText('올라온 공지가 없어요')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '뒤로' }));
    expect(await screen.findByRole('heading', { name: '홈 화면' })).toBeInTheDocument();
  });
});
