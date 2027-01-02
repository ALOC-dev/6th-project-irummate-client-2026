import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { paths, routePatterns } from '@app/router/paths';
import { resetChatMock } from '@test/msw/handlers/chat';
import { MINUTE, serverTimeFromNow } from '@test/msw/fixtures/serverTime';
import { mswUserId } from '@test/msw/fixtures/session';
import { renderWithQuery } from '@test/renderWithQuery';

import { chatKeys } from '../hooks/useChat';
import type { ChatSendFrame } from '../model/chatEvents';
import type { ServerChatRoom } from '../model/serverChat';
import { ChatRoomView } from '../ui/ChatRoomView';
import type { ChatConnectionHandlers, CreateChatConnection } from './chatConnection';
import { ChatSocketHost } from './ChatSocketHost';

// 서버 대신 시험이 이벤트를 넣는 연결. connected를 바꿔 끊긴 상태를 흉내 낸다.
function fakeConnection() {
  const sent: ChatSendFrame[] = [];
  const state = { connected: true, starts: 0, stops: 0 };
  let handlers: ChatConnectionHandlers | null = null;
  const create: CreateChatConnection = (next) => {
    handlers = next;
    return {
      start: () => { state.starts += 1; },
      stop: () => { state.stops += 1; },
      reconnect: () => {},
      send: (frame) => {
        if (!state.connected) return false;
        sent.push(frame);
        return true;
      },
    };
  };
  const emit = (run: (current: ChatConnectionHandlers) => void) => act(() => {
    if (!handlers) throw new Error('연결이 아직 없음');
    run(handlers);
  });
  return { create, sent, state, emit };
}

function renderRoom(roomId: string, connection: ReturnType<typeof fakeConnection>) {
  return renderWithQuery([
    {
      path: routePatterns.chatRoom,
      element: (
        <ChatSocketHost createConnection={connection.create} myUserId={mswUserId}>
          <ChatRoomView today={new Date(2026, 10, 18)} myUserId={mswUserId} />
        </ChatSocketHost>
      ),
    },
    { path: paths.chats, element: <h1>채팅 목록</h1> },
  ], paths.chatRoom(roomId));
}

async function typeAndSend(text: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('메시지'), text);
  await user.click(screen.getByRole('button', { name: '메시지 보내기' }));
  return user;
}

describe('ChatSocketHost + ChatRoomView', () => {
  beforeEach(() => resetChatMock());

  it('보낸 메시지는 확인 전까지 "보내는 중"이고, 확인과 서버 메시지가 와도 말풍선은 하나다', async () => {
    const connection = fakeConnection();
    renderRoom('1', connection);
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    await typeAndSend('내일 봬요');

    expect(screen.getByLabelText('메시지')).toHaveValue('');
    expect(screen.getByText('보내는 중')).toBeInTheDocument();
    expect(connection.sent).toEqual([{ roomId: 1, message: '내일 봬요', clientMessageId: expect.any(String) }]);
    const clientMessageId = connection.sent[0]?.clientMessageId ?? '';
    const bubble = screen.getByText('내일 봬요');
    expect(bubble.parentElement).toHaveClass('animate-irum-send');

    connection.emit((h) => h.onEvent({ type: 'SEND_ACK', roomId: 1, clientMessageId, messageId: 100 }));
    connection.emit((h) => h.onEvent({
      type: 'MESSAGE', roomId: 1, messageId: 100, senderId: mswUserId, message: '내일 봬요', createdAt: '2026-11-18T21:05:00', isRead: false,
    }));

    await waitFor(() => expect(screen.queryByText('보내는 중')).not.toBeInTheDocument());
    expect(screen.getAllByText('내일 봬요')).toHaveLength(1);
    expect(screen.getByText('21:05')).toBeInTheDocument();
    // 같은 말풍선을 이어 쓴다(새로 만들면 올라오던 움직임이 끊긴다).
    expect(screen.getByText('내일 봬요')).toBe(bubble);
  });

  it('방을 나갔다 들어오면 앞서 보낸 메시지는 움직이지 않는다', async () => {
    const connection = fakeConnection();
    const { router } = renderWithQuery([{
      element: <ChatSocketHost createConnection={connection.create} myUserId={mswUserId}><Outlet /></ChatSocketHost>,
      children: [
        { path: routePatterns.chatRoom, element: <ChatRoomView today={new Date(2026, 10, 18)} myUserId={mswUserId} /> },
        { path: paths.chats, element: <h1>채팅 목록</h1> },
      ],
    }], paths.chatRoom('1'));
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    await typeAndSend('내일 봬요');
    expect(screen.getByText('내일 봬요').parentElement).toHaveClass('animate-irum-send');

    await act(() => router.navigate(paths.chats));
    await act(() => router.navigate(paths.chatRoom('1')));
    expect((await screen.findByText('내일 봬요')).parentElement).not.toHaveClass('animate-irum-send');
  });

  it('보내기 오류가 오면 실패로 두고, 다시 보내면 같은 clientMessageId로 보낸다', async () => {
    const connection = fakeConnection();
    renderRoom('1', connection);
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    const user = await typeAndSend('안녕');

    connection.emit((h) => h.onSendError({ errorCode: 'USER_BLOCKED', message: '차단' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('해당 사용자와의 상호작용이 제한되어 있습니다.');
    expect(screen.getByText('전송 실패')).toBeInTheDocument();

    await user.click(within(alert).getByRole('button', { name: '다시 보내기' }));
    expect(screen.getByText('보내는 중')).toBeInTheDocument();
    expect(connection.sent).toHaveLength(2);
    expect(connection.sent[1]?.clientMessageId).toBe(connection.sent[0]?.clientMessageId);
  });

  it('실패한 메시지를 지우면 화면에서 사라진다', async () => {
    const connection = fakeConnection();
    renderRoom('1', connection);
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    const user = await typeAndSend('지울 메시지');
    connection.emit((h) => h.onSendError({ errorCode: 'INVALID_INPUT', message: '' }));
    await user.click(await screen.findByRole('button', { name: '삭제' }));
    expect(screen.queryByText('지울 메시지')).not.toBeInTheDocument();
  });

  it('끊긴 동안 보낸 메시지는 다시 연결되면 같은 clientMessageId로 보낸다', async () => {
    const connection = fakeConnection();
    renderRoom('1', connection);
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    connection.state.connected = false;
    await typeAndSend('끊겼을 때');
    expect(connection.sent).toHaveLength(0);
    expect(screen.getByText('보내는 중')).toBeInTheDocument();

    connection.state.connected = true;
    connection.emit((h) => h.onOpen());
    expect(connection.sent).toEqual([{ roomId: 1, message: '끊겼을 때', clientMessageId: expect.any(String) }]);
  });

  it('상대 메시지는 대화에 붙고, 미읽음 알림은 방·전체 개수를 서버 값으로 바꾼다', async () => {
    const connection = fakeConnection();
    const { queryClient } = renderRoom('1', connection);
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');

    connection.emit((h) => h.onEvent({
      type: 'MESSAGE', roomId: 1, messageId: 200, senderId: 'mate-prev-1', senderName: '지아', message: '좋아요!', createdAt: serverTimeFromNow(MINUTE), isRead: false,
    }));
    // 읽음 처리 뒤 목록을 서버에서 다시 받으므로(모의 서버에는 이 메시지가 없다) 이벤트 직후에 본다.
    const rooms = queryClient.getQueryData<ServerChatRoom[]>(chatKeys.rooms());
    expect(rooms?.[0]).toMatchObject({ roomId: 1, lastMessage: '좋아요!' });
    expect(await screen.findByText('좋아요!')).toBeInTheDocument();

    connection.emit((h) => h.onEvent({ type: 'NOTIFICATION', roomId: 2, messageId: 201, unreadCount: 3, totalUnreadCount: 7 }));
    expect(queryClient.getQueryData(chatKeys.unreadCount())).toBe(7);
    expect(queryClient.getQueryData<ServerChatRoom[]>(chatKeys.rooms())?.find((room) => room.roomId === 2)?.unreadCount).toBe(3);
  });

  it('앱이 뒤로 가면 연결을 끊고, 돌아오면 다시 연결한다', async () => {
    const connection = fakeConnection();
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    renderRoom('1', connection);
    await screen.findByText('혹시 입사 전에 한 번 만나볼래요?');
    expect(connection.state.starts).toBe(1);

    visibility.mockReturnValue('hidden');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(connection.state.stops).toBe(1);

    visibility.mockReturnValue('visible');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(connection.state.starts).toBe(2);
    visibility.mockRestore();
  });
});
