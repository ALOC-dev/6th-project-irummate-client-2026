// 채팅 실시간 연결(STOMP)로 오가는 값. 서버 docs/chat-app-integration.md와 chat dto의 이름을 그대로 쓴다.
// 서버 이벤트는 /user/queue/chat-events 한 곳으로 오고 type으로 나뉜다. 오류는 /user/queue/chat-errors로 온다.

/** 서버가 보내는 이벤트. 방 번호는 숫자, 사람 번호는 암호화된 글자다. */
export type ChatEvent =
  | {
    type: 'MESSAGE';
    roomId: number;
    messageId: number;
    senderId: string;
    senderName?: string;
    message: string;
    createdAt: string;
    /** 1:1 방에서 상대가 읽었는지. 모집방은 null */
    isRead: boolean | null;
  }
  | { type: 'READ'; roomId: number; readerId: string; lastReadMessageId: number }
  | { type: 'NOTIFICATION'; roomId: number; messageId: number; unreadCount: number; totalUnreadCount: number }
  | { type: 'SEND_ACK'; roomId: number; clientMessageId: string; messageId: number };

/** 보내기(/app/chat/send) 본문. clientMessageId는 재전송해도 같은 값을 쓴다(서버가 중복을 막는다). */
export interface ChatSendFrame {
  roomId: number;
  message: string;
  clientMessageId: string;
}

/** /user/queue/chat-errors 또는 연결 거절(ERROR 프레임)의 본문 */
export interface ChatSocketError {
  errorCode: string;
  message: string;
}

/** 서버 메시지 길이 제한(ChatMessageSendRequestDto @Size max 500) */
export const CHAT_MESSAGE_MAX_LENGTH = 500;

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

/** 이벤트 본문(JSON 글자)을 읽는다. 모르는 type이거나 필수 값이 빠졌으면 null(무시한다). */
export function parseChatEvent(body: string): ChatEvent | null {
  const data = parseJson(body);
  if (!isObject(data)) return null;
  const roomId = num(data.roomId);
  if (roomId === null) return null;
  switch (data.type) {
    case 'MESSAGE': {
      const messageId = num(data.messageId);
      const senderId = str(data.senderId);
      if (messageId === null || senderId === null) return null;
      const event: ChatEvent = {
        type: 'MESSAGE',
        roomId,
        messageId,
        senderId,
        message: str(data.message) ?? '',
        createdAt: str(data.createdAt) ?? '',
        isRead: typeof data.isRead === 'boolean' ? data.isRead : null,
      };
      const senderName = str(data.senderName);
      if (senderName) event.senderName = senderName;
      return event;
    }
    case 'READ': {
      const readerId = str(data.readerId);
      const lastReadMessageId = num(data.lastReadMessageId);
      if (readerId === null || lastReadMessageId === null) return null;
      return { type: 'READ', roomId, readerId, lastReadMessageId };
    }
    case 'NOTIFICATION': {
      const unreadCount = num(data.unreadCount);
      const totalUnreadCount = num(data.totalUnreadCount);
      if (unreadCount === null || totalUnreadCount === null) return null;
      return { type: 'NOTIFICATION', roomId, messageId: num(data.messageId) ?? 0, unreadCount, totalUnreadCount };
    }
    case 'SEND_ACK': {
      const clientMessageId = str(data.clientMessageId);
      const messageId = num(data.messageId);
      if (clientMessageId === null || messageId === null) return null;
      return { type: 'SEND_ACK', roomId, clientMessageId, messageId };
    }
    default:
      return null;
  }
}

/** 오류 본문을 읽는다. 모양이 다르면 알 수 없는 오류로 둔다. */
export function parseChatError(body: string): ChatSocketError {
  const data = parseJson(body);
  if (!isObject(data)) return { errorCode: 'UNKNOWN', message: '' };
  return { errorCode: str(data.errorCode) ?? 'UNKNOWN', message: str(data.message) ?? '' };
}

/** 보내기 실패 안내. 서버 안내 문서가 정한 문구가 있으면 그것을 쓴다. */
export function sendFailureText(error: ChatSocketError): string {
  switch (error.errorCode) {
    case 'USER_BLOCKED':
      return '해당 사용자와의 상호작용이 제한되어 있습니다.';
    case 'CHAT_ROOM_CLOSED':
      return '끝난 채팅방이라 메시지를 보낼 수 없어요.';
    default:
      return '메시지를 보내지 못했어요.';
  }
}
