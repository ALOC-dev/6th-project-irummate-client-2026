import { describe, expect, it } from 'vitest';

import { applyMessageToRooms, markReadUpTo, setRoomUnread, toServerMessage, upsertMessage, type ChatMessagePages } from './chatCache';
import { pendingReducer, type PendingMessage } from './pendingMessages';
import type { ServerChatRoom } from './serverChat';

function pages(...ids: number[][]): ChatMessagePages {
  return {
    pages: ids.map((list, index) => ({
      messages: list.map((messageId) => ({ messageId, senderId: messageId % 2 ? 'me' : 'other', message: `m${messageId}`, createdAt: '' })),
      hasNext: index < ids.length - 1,
    })),
    pageParams: ids.map((_, index) => (index ? index : null)),
  };
}

const idsOf = (data: ChatMessagePages | undefined) => data?.pages.map((page) => page.messages.map((item) => item.messageId));

describe('upsertMessage', () => {
  it.each([
    ['가장 새 메시지는 첫 쪽 맨 앞에', [[5, 4], [3, 2]], 6, [[6, 5, 4], [3, 2]]],
    ['늦게 도착한 중간 번호는 순서에 맞게', [[7, 5], [3]], 6, [[7, 6, 5], [3]]],
    ['첫 쪽보다 오래된 번호는 첫 쪽 끝에', [[7, 6]], 2, [[7, 6, 2]]],
    ['이미 있는 번호는 하나만 남긴다', [[5, 4], [3]], 3, [[5, 4], [3]]],
  ])('%s', (_name, before, id, after) => {
    const result = upsertMessage(pages(...before), { messageId: id, senderId: 'x', message: '새', createdAt: '' });
    expect(idsOf(result)).toEqual(after);
  });

  it('같은 번호가 다시 오면 새 값으로 바꾼다(확인 뒤 서버 메시지 반향)', () => {
    const result = upsertMessage(pages([5, 4]), { messageId: 5, senderId: 'me', message: 'm5', createdAt: '2026-12-26T10:00:00', senderName: '나' });
    expect(result?.pages[0]?.messages[0]).toMatchObject({ messageId: 5, createdAt: '2026-12-26T10:00:00', senderName: '나' });
  });

  it('불러오지 않은 방은 그대로 둔다', () => {
    expect(upsertMessage(undefined, { messageId: 1 })).toBeUndefined();
  });
});

describe('markReadUpTo', () => {
  it('그 번호까지의 내 메시지만 읽음으로 둔다', () => {
    const result = markReadUpTo(pages([5, 4, 3, 2, 1]), 'me', 3);
    const read = result?.pages[0]?.messages.filter((item) => item.isRead).map((item) => item.messageId);
    expect(read).toEqual([3, 1]);
  });
});

describe('toServerMessage', () => {
  it('모집방(isRead null)은 읽음 값을 두지 않고, 보낸 사람 이름을 남긴다', () => {
    expect(toServerMessage({ type: 'MESSAGE', roomId: 2, messageId: 9, senderId: 'b', senderName: '민지', message: '네', createdAt: 't', isRead: null }))
      .toEqual({ messageId: 9, senderId: 'b', senderName: '민지', message: '네', createdAt: 't' });
  });
});

const room = (roomId: number, lastMessageTime: string): ServerChatRoom => ({ roomId, type: 'MATCH', lastMessage: '예전', lastMessageTime, unreadCount: 0 });

describe('applyMessageToRooms', () => {
  const rooms = [room(1, '2026-12-26T09:00:00'), room(2, '2026-12-26T08:00:00')];
  const message = (roomId: number, createdAt: string) =>
    ({ type: 'MESSAGE', roomId, messageId: 1, senderId: 'a', message: '새 메시지', createdAt, isRead: null }) as const;

  it('마지막 메시지를 바꾸고 맨 위로 올린다', () => {
    const result = applyMessageToRooms(rooms, message(2, '2026-12-26T10:00:00'));
    expect(result?.map((item) => item.roomId)).toEqual([2, 1]);
    expect(result?.[0]).toMatchObject({ lastMessage: '새 메시지', lastMessageTime: '2026-12-26T10:00:00' });
  });

  it('더 오래된 메시지는 미리보기를 덮지 않는다', () => {
    expect(applyMessageToRooms(rooms, message(1, '2026-12-26T07:00:00'))).toBe(rooms);
  });

  it('목록에 없는 방이면 null(목록을 다시 받는다)', () => {
    expect(applyMessageToRooms(rooms, message(3, '2026-12-26T10:00:00'))).toBeNull();
  });
});

describe('setRoomUnread', () => {
  it('그 방의 안 읽은 수만 서버 값으로 바꾼다', () => {
    const result = setRoomUnread([room(1, ''), room(2, '')], 2, 4);
    expect(result?.map((item) => item.unreadCount)).toEqual([0, 4]);
  });
});

describe('pendingReducer', () => {
  const pending = (id: string, status: PendingMessage['status'] = 'sending'): PendingMessage =>
    ({ clientMessageId: id, roomId: 1, text: id, createdAt: '', status });

  it.each([
    ['add', [], { type: 'add', message: pending('a') }, [['a', 'sending']]],
    ['remove', [pending('a'), pending('b')], { type: 'remove', clientMessageId: 'a' }, [['b', 'sending']]],
    ['fail', [pending('a')], { type: 'fail', clientMessageId: 'a', failure: 'x' }, [['a', 'failed']]],
    ['failOldest는 보내는 중인 것 중 가장 먼저 보낸 것', [pending('a', 'failed'), pending('b'), pending('c')], { type: 'failOldest', failure: 'x' }, [['a', 'failed'], ['b', 'failed'], ['c', 'sending']]],
    ['failOldest: 보내는 중인 것이 없으면 그대로', [pending('a', 'failed')], { type: 'failOldest', failure: 'x' }, [['a', 'failed']]],
    ['retry', [pending('a', 'failed')], { type: 'retry', clientMessageId: 'a' }, [['a', 'sending']]],
  ] as const)('%s', (_name, state, action, expected) => {
    const result = pendingReducer([...state], action);
    expect(result.map((item) => [item.clientMessageId, item.status])).toEqual(expected);
  });

  it('다시 보내면 실패 안내를 지운다', () => {
    const [result] = pendingReducer([{ ...pending('a', 'failed'), failure: '차단' }], { type: 'retry', clientMessageId: 'a' });
    expect(result?.failure).toBeUndefined();
  });
});
