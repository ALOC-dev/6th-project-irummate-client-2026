import { describe, expect, it } from 'vitest';

import { parseChatError, parseChatEvent, sendFailureText } from './chatEvents';

describe('parseChatEvent', () => {
  it.each([
    [
      'MESSAGE',
      { type: 'MESSAGE', roomId: 1, messageId: 7, senderId: 'a', senderName: '지아', message: '안녕', createdAt: '2026-12-26T10:00:00', isRead: false },
      { type: 'MESSAGE', roomId: 1, messageId: 7, senderId: 'a', senderName: '지아', message: '안녕', createdAt: '2026-12-26T10:00:00', isRead: false },
    ],
    [
      'MESSAGE(모집방: isRead null, 이름 없음)',
      { type: 'MESSAGE', roomId: 2, messageId: 8, senderId: 'b', message: '네', createdAt: '2026-12-26T10:00:00', isRead: null },
      { type: 'MESSAGE', roomId: 2, messageId: 8, senderId: 'b', message: '네', createdAt: '2026-12-26T10:00:00', isRead: null },
    ],
    [
      'READ',
      { type: 'READ', roomId: 1, readerId: 'a', lastReadMessageId: 7 },
      { type: 'READ', roomId: 1, readerId: 'a', lastReadMessageId: 7 },
    ],
    [
      'NOTIFICATION',
      { type: 'NOTIFICATION', roomId: 1, messageId: 7, unreadCount: 2, totalUnreadCount: 5 },
      { type: 'NOTIFICATION', roomId: 1, messageId: 7, unreadCount: 2, totalUnreadCount: 5 },
    ],
    [
      'SEND_ACK',
      { type: 'SEND_ACK', roomId: 1, clientMessageId: 'uuid-1', messageId: 9 },
      { type: 'SEND_ACK', roomId: 1, clientMessageId: 'uuid-1', messageId: 9 },
    ],
  ])('%s', (_name, body, expected) => {
    expect(parseChatEvent(JSON.stringify(body))).toEqual(expected);
  });

  it.each([
    ['JSON이 아님', '안녕'],
    ['모르는 type', JSON.stringify({ type: 'TYPING', roomId: 1 })],
    ['방 번호 없음', JSON.stringify({ type: 'READ', readerId: 'a', lastReadMessageId: 1 })],
    ['ACK에 messageId 없음', JSON.stringify({ type: 'SEND_ACK', roomId: 1, clientMessageId: 'x' })],
    ['MESSAGE에 senderId 없음', JSON.stringify({ type: 'MESSAGE', roomId: 1, messageId: 1 })],
  ])('%s → 무시', (_name, body) => {
    expect(parseChatEvent(body)).toBeNull();
  });
});

describe('parseChatError', () => {
  it.each([
    [JSON.stringify({ errorCode: 'USER_BLOCKED', message: '차단' }), { errorCode: 'USER_BLOCKED', message: '차단' }],
    ['깨진 본문', { errorCode: 'UNKNOWN', message: '' }],
  ])('%s', (body, expected) => {
    expect(parseChatError(body)).toEqual(expected);
  });
});

describe('sendFailureText', () => {
  it.each([
    ['USER_BLOCKED', '해당 사용자와의 상호작용이 제한되어 있습니다.'],
    ['CHAT_ROOM_CLOSED', '끝난 채팅방이라 메시지를 보낼 수 없어요.'],
    ['INVALID_INPUT', '메시지를 보내지 못했어요.'],
  ])('%s', (errorCode, expected) => {
    expect(sendFailureText({ errorCode, message: '' })).toBe(expected);
  });
});
