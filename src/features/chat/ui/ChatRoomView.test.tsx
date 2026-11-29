import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { routePatterns, paths } from '@app/router/paths';
import { fail } from '@test/msw/handlers/envelope';
import { getChatMockReadCursor, resetChatMock } from '@test/msw/handlers/chat';
import { mswUserId } from '@test/msw/fixtures/session';
import { server } from '@test/msw/server';
import { renderWithQuery } from '@test/renderWithQuery';

import { ChatRoomView } from './ChatRoomView';

function renderRoom(roomId: string) {
  return renderWithQuery([
    { path: routePatterns.chatRoom, element: <ChatRoomView today={new Date(2026, 10, 18)} myUserId={mswUserId} /> },
    { path: paths.chats, element: <h1>채팅 목록</h1> },
  ], paths.chatRoom(roomId));
}

describe('ChatRoomView', () => {
  beforeEach(() => resetChatMock());

  it('방 정보와 서버 메시지를 오래된 것부터 보여준다', async () => {
    renderRoom('1');
    expect(await screen.findByRole('heading', { name: '지아' })).toBeInTheDocument();
    expect(screen.queryByText('매칭')).not.toBeInTheDocument();
    expect(screen.getByText('매칭 성사')).toBeInTheDocument();
    expect(screen.getByText('11월 18일 수요일')).toBeInTheDocument();
    const first = await screen.findByText('안녕하세요! 매칭돼서 반가워요');
    const last = screen.getByText('혹시 입사 전에 한 번 만나볼래요?');
    expect(first.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('저도요! 생활 패턴이 많이 비슷하더라고요').parentElement).toHaveClass('justify-end');
  });

  it('가장 최근 메시지까지 읽었다고 서버에 알린다', async () => {
    renderRoom('1');
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    await waitFor(() => expect(getChatMockReadCursor(1)).toBe(4));
  });

  it('단체방은 이름을 모르는 참여자 이름 줄에 방 이름을 쓰지 않는다', async () => {
    renderRoom('2');
    await screen.findByText('6시에 로비에서 봬요!');
    expect(screen.getAllByText('오늘 저녁 학식 같이 드실 분')).toHaveLength(1);
  });

  it('사람 채팅방 메시지 보내기는 아직 준비 중이라고 알린다(가짜로 붙이지 않음)', async () => {
    const user = userEvent.setup();
    renderRoom('1');
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    await user.type(screen.getByLabelText('메시지'), '내일 이야기해요');
    await user.click(screen.getByRole('button', { name: '메시지 보내기' }));
    expect(screen.getByRole('status')).toHaveTextContent('메시지 보내기는 준비 중이에요');
    expect(screen.queryByText('내일 이야기해요')).not.toBeInTheDocument();
  });

  it('이룸봇은 서버 챗봇의 답을 보여준다', async () => {
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '신청 마감 언제예요?{Enter}');
    expect(screen.getByText('신청 마감 언제예요?')).toBeInTheDocument();
    expect(await screen.findByText(/10월 6일 23:59까지예요. 매칭이/)).toBeInTheDocument();
    expect(screen.getByLabelText('메시지')).toHaveValue('');
  });

  it('챗봇이 답하지 못하면 안내한다', async () => {
    server.use(http.post('*/api/chatbot/ask', () => fail(500, 'INTERNAL_SERVER_ERROR', '서버 오류')));
    const user = userEvent.setup();
    renderRoom('bot');
    await user.type(screen.getByLabelText('메시지'), '안녕{Enter}');
    expect(await screen.findByText('답변을 받지 못했어요. 잠시 후 다시 물어봐 주세요.')).toBeInTheDocument();
  });

  it('없는 채팅방은 안내하고 임의의 방을 열지 않는다', async () => {
    renderRoom('999');
    expect(await screen.findByRole('heading', { name: '채팅방을 찾을 수 없어요' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '채팅 목록으로' })).toBeInTheDocument();
  });
});
