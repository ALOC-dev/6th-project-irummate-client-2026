import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { resetChatMock } from '@test/msw/handlers/chat';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { ChatListView } from './ChatListView';

function renderList() {
  return renderWithQuery([{ path: paths.chats, element: <ChatListView /> }], paths.chats);
}

describe('ChatListView', () => {
  beforeEach(() => resetChatMock());

  it('고정한 챗봇을 맨 위에, 서버 채팅방은 미리보기·안 읽은 수와 함께 보여준다', async () => {
    renderList();
    expect(screen.getByRole('heading', { name: '채팅' })).toBeInTheDocument();
    const jia = await screen.findByRole('button', { name: '매칭 채팅 지아, 안 읽은 메시지 2개' });
    const rooms = screen.getAllByRole('listitem');
    expect(rooms).toHaveLength(5);
    expect(within(rooms[0]!).getByText('이룸봇')).toBeInTheDocument();
    expect(within(jia).getByText('혹시 입사 전에 한 번 만나볼래요?')).toBeInTheDocument();
    expect(within(jia).getByText('방금')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '매이트 채팅 오늘 저녁 학식 같이 드실 분, 안 읽은 메시지 2개' })).toBeInTheDocument();
  });

  it('유형 필터로 목록을 좁힌다', async () => {
    renderList();
    await screen.findByText('지아');
    await userEvent.click(screen.getByRole('button', { name: '매이트' }));
    expect(screen.getByRole('button', { name: '매이트' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('생수 2L 24병 나눠 사요')).toBeInTheDocument();
    expect(screen.queryByText('지아')).not.toBeInTheDocument();
  });

  it('불러오지 못해도 이룸봇은 쓸 수 있고 다시 시도할 수 있다', async () => {
    server.use(http.get('*/api/chat/rooms', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    renderList();
    expect(await screen.findByRole('alert')).toHaveTextContent('채팅 목록을 불러오지 못했어요');
    expect(screen.getByText('이룸봇')).toBeInTheDocument();
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('지아')).toBeInTheDocument();
  });
});
