// 개발용 가짜 서버(MSW) 모드의 연결. MSW는 WebSocket을 흉내 내지 않으므로, 보낸 메시지를 서버처럼 확인(SEND_ACK)하고 되돌려 준다(MESSAGE).
// 저장하지 않아서 목록을 다시 받으면 사라진다. 화면 확인용이다.
import type { CreateChatConnection } from './chatConnection';

export function echoConnection(myUserId: string | null): CreateChatConnection {
  return (handlers) => {
    let open = false;
    let nextId = Date.now();
    const later = (run: () => void) => setTimeout(run, 150);
    return {
      start() {
        if (open) return;
        open = true;
        later(handlers.onOpen);
      },
      stop() {
        open = false;
      },
      reconnect() {},
      send(frame) {
        if (!open) return false;
        const messageId = nextId++;
        later(() => {
          handlers.onEvent({ type: 'SEND_ACK', roomId: frame.roomId, clientMessageId: frame.clientMessageId, messageId });
          handlers.onEvent({
            type: 'MESSAGE',
            roomId: frame.roomId,
            messageId,
            senderId: myUserId ?? '',
            message: frame.message,
            createdAt: new Date().toISOString(),
            isRead: null,
          });
        });
        return true;
      },
    };
  };
}
