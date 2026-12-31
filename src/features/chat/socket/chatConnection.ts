// 채팅 실시간 연결. 화면 쪽(ChatSocketHost)은 이 모양만 알고, STOMP 라이브러리는 stompConnection.ts에만 둔다.
// 시험과 개발용 가짜 서버(MSW) 모드에서는 같은 모양의 가짜 연결을 넣는다.
import type { ChatEvent, ChatSendFrame, ChatSocketError } from '../model/chatEvents';

export interface ChatConnectionHandlers {
  /** /user/queue/chat-events로 온 이벤트 */
  onEvent: (event: ChatEvent) => void;
  /** /user/queue/chat-errors로 온 보내기 실패. 어느 전송의 실패인지는 오지 않는다. */
  onSendError: (error: ChatSocketError) => void;
  /** 연결되고 구독까지 마쳤다(처음 연결과 재연결 모두) */
  onOpen: () => void;
  /** 연결이 끊겼다. 연결 쪽이 알아서 다시 연결한다. */
  onClose: () => void;
}

export interface ChatConnection {
  /** 연결을 시작한다. 끊기면 다시 연결한다. */
  start: () => void;
  /** 연결을 끊고 다시 연결하지 않는다(로그아웃, 앱이 뒤로 감). */
  stop: () => void;
  /** 연결돼 있지 않으면 기다리지 않고 바로 다시 연결한다(네트워크 복구). */
  reconnect: () => void;
  /** 연결돼 있을 때만 보낸다. 보내지 못했으면 false(연결되면 다시 보낸다). */
  send: (frame: ChatSendFrame) => boolean;
}

export type CreateChatConnection = (handlers: ChatConnectionHandlers) => ChatConnection;
