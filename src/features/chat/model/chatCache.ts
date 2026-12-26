// 실시간 이벤트를 쿼리 캐시(방 목록·방 메시지)에 반영하는 순수 함수. 입력을 바꾸지 않고 새 값을 돌려준다.
// 메시지는 서버 번호(messageId)로 합친다: 같은 번호가 다시 오면(내 메시지 반향, 재연결 뒤 조회) 하나로 둔다.
import type { InfiniteData } from '@tanstack/react-query';

import type { ChatMessagePage } from '../api/chatApi';
import type { ChatEvent } from './chatEvents';
import type { ServerChatMessage, ServerChatRoom } from './serverChat';

export type ChatMessagePages = InfiniteData<ChatMessagePage, number | null>;
type MessageEvent = Extract<ChatEvent, { type: 'MESSAGE' }>;

/** 이벤트 → 방 메시지 한 줄(조회 API 모양). 실시간 이벤트에만 있는 보낸 사람 이름도 남긴다. */
export function toServerMessage(event: MessageEvent): ServerChatMessage {
  const message: ServerChatMessage = {
    messageId: event.messageId,
    senderId: event.senderId,
    message: event.message,
    createdAt: event.createdAt,
  };
  if (event.isRead !== null) message.isRead = event.isRead;
  if (event.senderName) message.senderName = event.senderName;
  return message;
}

/**
 * 메시지를 넣는다. 이미 있는 번호면 새 값으로 바꾸고, 없으면 첫 쪽(최신 쪽)에 번호 순서(최신 먼저)를 지켜 끼운다.
 * 아직 불러오지 않은 방(data 없음)은 그대로 둔다. 처음 열 때 조회로 받는다.
 */
export function upsertMessage(data: ChatMessagePages | undefined, message: ServerChatMessage): ChatMessagePages | undefined {
  if (!data || message.messageId == null) return data;
  const id = message.messageId;
  const found = data.pages.some((page) => page.messages.some((item) => item.messageId === id));
  if (found) {
    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        messages: page.messages.map((item) => (item.messageId === id ? { ...item, ...message } : item)),
      })),
    };
  }
  const [first, ...rest] = data.pages;
  if (!first) return { ...data, pages: [{ messages: [message], hasNext: false }] };
  const at = first.messages.findIndex((item) => (item.messageId ?? 0) < id);
  const messages = at === -1 ? [...first.messages, message] : [...first.messages.slice(0, at), message, ...first.messages.slice(at)];
  return { ...data, pages: [{ ...first, messages }, ...rest] };
}

/** 1:1 방 상대가 lastReadMessageId까지 읽었다: 그 번호까지의 내 메시지를 읽음으로 둔다. */
export function markReadUpTo(data: ChatMessagePages | undefined, myUserId: string, lastReadMessageId: number): ChatMessagePages | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      messages: page.messages.map((item) =>
        item.senderId === myUserId && (item.messageId ?? Infinity) <= lastReadMessageId && item.isRead !== true
          ? { ...item, isRead: true }
          : item),
    })),
  };
}

/**
 * 방 목록에 새 메시지를 반영한다(마지막 메시지·시각, 맨 위로). 목록에 없는 방이면 null:
 * 방금 생긴 방이라 목록을 다시 받아야 한다.
 */
export function applyMessageToRooms(rooms: ServerChatRoom[] | undefined, event: MessageEvent): ServerChatRoom[] | null {
  if (!rooms) return null;
  const index = rooms.findIndex((room) => room.roomId === event.roomId);
  if (index === -1) return null;
  const current = rooms[index];
  if (!current) return null;
  // 재연결 뒤 예전 메시지가 다시 와도 더 최신 미리보기를 덮지 않는다.
  if (Date.parse(current.lastMessageTime ?? '') > Date.parse(event.createdAt)) return rooms;
  const room: ServerChatRoom = { ...current, lastMessage: event.message, lastMessageTime: event.createdAt };
  return [room, ...rooms.slice(0, index), ...rooms.slice(index + 1)];
}

/** 방의 안 읽은 수를 서버 값으로 바꾼다. 목록에 없는 방이면 그대로 둔다. */
export function setRoomUnread(rooms: ServerChatRoom[] | undefined, roomId: number, unreadCount: number): ServerChatRoom[] | undefined {
  if (!rooms) return rooms;
  return rooms.map((room) => (room.roomId === roomId ? { ...room, unreadCount } : room));
}
