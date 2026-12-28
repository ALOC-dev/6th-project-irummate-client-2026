import type { components } from '@shared/api/generated/schema';

import type { ChatMessage, ChatRoomIcon, ChatRoomSummary } from './types';

export type ServerChatRoom = components['schemas']['ChatRoomResponseDto'];
/** 조회 API의 메시지. 실시간 이벤트(MESSAGE)로 받은 것은 보낸 사람 이름(senderName)도 있다. */
export type ServerChatMessage = components['schemas']['ChatMessageResponseDto'] & { senderName?: string };

type RecruitmentCategory = 'MEAL' | 'HOBBY' | 'GROUP_BUY' | 'OTHER';

const RECRUITMENT_LABEL: Record<RecruitmentCategory, string> = {
  MEAL: '밥',
  HOBBY: '취미',
  GROUP_BUY: '공동구매',
  OTHER: '기타',
};

// 매이트 방 아이콘은 매이트 카드와 같은 그림을 쓴다. 그림이 없는 분류는 이름 첫 글자 아바타다.
const RECRUITMENT_ICON: Partial<Record<RecruitmentCategory, ChatRoomIcon>> = {
  MEAL: 'utensils',
  HOBBY: 'gamepad',
  GROUP_BUY: 'dollar',
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** 목록의 마지막 메시지 시각: 방금·N분 전·N시간 전·어제·N일 전·M월 D일 */
export function formatRoomTime(value: string | undefined, now: Date): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const days = Math.round((startOfDay(now) - startOfDay(date)) / (24 * HOUR));
  if (days <= 0) {
    const elapsed = Math.max(0, now.getTime() - date.getTime());
    if (elapsed < MINUTE) return '방금';
    if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}분 전`;
    return `${Math.floor(elapsed / HOUR)}시간 전`;
  }
  if (days === 1) return '어제';
  if (days < 7) return `${days}일 전`;
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/** 말풍선 옆 시각 'HH:mm' */
export function formatMessageTime(value: string | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// 아바타 색은 숫자 번호로 정한다. 서버 사용자 번호는 암호화된 글자라 글자로 숫자를 만든다.
export function seedOf(value: string | undefined): number | undefined {
  if (!value) return undefined;
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) % 100_000;
  return hash;
}

/** 서버 채팅방 → 화면 목록 한 줄. 매칭 방은 상대 이름, 매이트 방은 모집 글 제목을 이름으로 쓴다. */
export function toChatRoomSummary(room: ServerChatRoom, now: Date): ChatRoomSummary {
  const id = String(room.roomId ?? '');
  const base = {
    id,
    lastAt: formatRoomTime(room.lastMessageTime, now),
    unread: room.unreadCount ?? 0,
    lastMessage: room.lastMessage ?? '',
    closed: room.status === 'CLOSED',
  };
  if (room.type === 'RECRUITMENT') {
    const category = room.recruitment?.category ?? 'OTHER';
    const count = room.recruitment?.participantCount;
    const summary: ChatRoomSummary = {
      ...base,
      name: room.recruitment?.title ?? '매이트 채팅',
      category: 'mate',
      group: true,
      subtitle: `${RECRUITMENT_LABEL[category]} 매이트${count ? ` · ${count}명 참여` : ''}`,
    };
    const icon = RECRUITMENT_ICON[category];
    if (icon) summary.icon = icon;
    return summary;
  }
  const summary: ChatRoomSummary = {
    ...base,
    name: room.partnerName ?? '알 수 없는 사용자',
    category: 'match',
    subtitle: '매칭 성사',
  };
  const peerId = seedOf(room.partnerId);
  if (peerId !== undefined) summary.peerId = peerId;
  // 최종 확정 영역(roommate)에 넘길 값. 페이지가 이 값을 골라 속성으로 넘긴다.
  if (room.partnerId) summary.partnerId = room.partnerId;
  if (room.matchStatus) summary.matchStatus = room.matchStatus;
  if (typeof room.confirmedByMe === 'boolean') summary.confirmedByMe = room.confirmedByMe;
  if (typeof room.canConfirm === 'boolean') summary.canConfirm = room.canConfirm;
  return summary;
}

/** 상대 사용자 번호로 매칭 방 번호를 찾는다. 매이트 방은 보지 않는다. 없으면 null. */
export function findMatchRoomId(rooms: readonly ServerChatRoom[], partnerId: string | null): string | null {
  if (!partnerId) return null;
  const room = rooms.find((item) => item.type === 'MATCH' && item.partnerId === partnerId);
  return room?.roomId == null ? null : String(room.roomId);
}

/** 서버 메시지 → 말풍선. 보낸 사람이 나인지는 로그인한 사용자 번호(같은 암호화 글자)와 비교한다. */
export function toChatMessage(message: ServerChatMessage, roomId: string, myUserId: string | null): ChatMessage {
  const mine = Boolean(myUserId) && message.senderId === myUserId;
  const chat: ChatMessage = {
    id: String(message.messageId ?? ''),
    roomId,
    sender: mine ? 'me' : 'other',
    text: message.message ?? '',
    sentAt: formatMessageTime(message.createdAt),
  };
  if (!mine) {
    const fromId = seedOf(message.senderId);
    if (fromId !== undefined) chat.fromId = fromId;
    if (message.senderId) chat.senderId = message.senderId;
    if (message.senderName) chat.from = message.senderName;
  }
  return chat;
}
