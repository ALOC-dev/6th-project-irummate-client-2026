// 채팅 실시간 연결을 로그인한 화면 묶음 동안 하나만 유지하고, 받은 이벤트를 쿼리 캐시에 반영한다.
// 규칙은 서버 docs/chat-app-integration.md를 따른다.
// - 연결(처음·재연결)마다 방 목록·안 읽은 수·열어 둔 방 메시지를 서버 값으로 다시 맞춘다. 앱 복귀도 다시 연결하므로 같다.
// - 안 읽은 수는 서버가 준 값(NOTIFICATION)으로만 바꾸고, 받은 메시지 수로 세지 않는다.
// - 보낸 메시지는 확인(SEND_ACK)을 받을 때까지 대기로 두고, 끊겼다 붙으면 같은 clientMessageId로 다시 보낸다.
// - 앱이 뒤로 가면 연결을 끊는다. 그동안 온 메시지는 푸시(FCM)가 알린다.
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';

import { appLifecycle } from '@shared/platform';

import { chatKeys } from '../hooks/useChat';
import { applyMessageToRooms, markReadUpTo, setRoomUnread, toServerMessage, upsertMessage, type ChatMessagePages } from '../model/chatCache';
import { sendFailureText, type ChatEvent, type ChatSocketError } from '../model/chatEvents';
import { pendingReducer, type PendingMessage } from '../model/pendingMessages';
import type { ServerChatRoom } from '../model/serverChat';
import type { ChatConnection, CreateChatConnection } from './chatConnection';

/** 확인(SEND_ACK)을 이만큼 기다려도 오지 않으면 실패로 둔다. 다시 보내면 서버가 같은 메시지를 중복 저장하지 않는다. */
export const SEND_ACK_TIMEOUT_MS = 15_000;
const SEND_TIMEOUT_TEXT = '메시지를 보내지 못했어요.';

interface ChatSocketValue {
  pending: PendingMessage[];
  send: (roomId: number, text: string) => void;
  retry: (clientMessageId: string) => void;
  discard: (clientMessageId: string) => void;
}

const ChatSocketContext = createContext<ChatSocketValue | null>(null);

function newClientMessageId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // randomUUID가 없는 오래된 WebView: 같은 모양(UUID v4)을 직접 만든다.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

interface ChatSocketHostProps {
  /** 연결을 만드는 함수. 바뀌면 연결을 새로 만든다(앱은 한 번만 만든다). */
  createConnection: CreateChatConnection;
  /** 로그인한 사용자 번호(서버가 준 글자). 내 메시지·내 읽음을 가려낸다. */
  myUserId: string | null;
  children: ReactNode;
}

export function ChatSocketHost({ createConnection, myUserId, children }: ChatSocketHostProps) {
  const queryClient = useQueryClient();
  const [pending, dispatch] = useReducer(pendingReducer, []);
  const pendingRef = useRef(pending);
  const myUserIdRef = useRef(myUserId);
  const connectionRef = useRef<ChatConnection | null>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  useEffect(() => {
    myUserIdRef.current = myUserId;
  }, [myUserId]);

  const clearTimer = useCallback((clientMessageId: string) => {
    clearTimeout(timers.current.get(clientMessageId));
    timers.current.delete(clientMessageId);
  }, []);

  // 보낸다. 연결이 없으면 대기로 두었다가 연결되면 보낸다. 어느 쪽이든 확인을 기다리는 시간은 지금부터 잰다.
  const transmit = useCallback((message: PendingMessage) => {
    connectionRef.current?.send({ roomId: message.roomId, message: message.text, clientMessageId: message.clientMessageId });
    clearTimer(message.clientMessageId);
    timers.current.set(message.clientMessageId, setTimeout(() => {
      timers.current.delete(message.clientMessageId);
      dispatch({ type: 'fail', clientMessageId: message.clientMessageId, failure: SEND_TIMEOUT_TEXT });
    }, SEND_ACK_TIMEOUT_MS));
  }, [clearTimer]);

  const handleEvent = useCallback((event: ChatEvent) => {
    const roomKey = chatKeys.messages(String(event.roomId));
    const me = myUserIdRef.current;
    switch (event.type) {
      case 'MESSAGE': {
        queryClient.setQueryData<ChatMessagePages>(roomKey, (data) => upsertMessage(data, toServerMessage(event)));
        const rooms = applyMessageToRooms(queryClient.getQueryData<ServerChatRoom[]>(chatKeys.rooms()), event);
        if (rooms) queryClient.setQueryData(chatKeys.rooms(), rooms);
        else void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
        return;
      }
      case 'READ':
        // 다른 기기에서 내가 읽었다: 안 읽은 수를 서버 값으로 다시 맞춘다(READ에는 개수가 없다).
        if (event.readerId === me) {
          void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
          void queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount() });
        } else if (me) {
          queryClient.setQueryData<ChatMessagePages>(roomKey, (data) => markReadUpTo(data, me, event.lastReadMessageId));
        }
        return;
      case 'NOTIFICATION':
        queryClient.setQueryData<ServerChatRoom[]>(chatKeys.rooms(), (rooms) => setRoomUnread(rooms, event.roomId, event.unreadCount));
        queryClient.setQueryData(chatKeys.unreadCount(), event.totalUnreadCount);
        return;
      case 'SEND_ACK': {
        const sent = pendingRef.current.find((item) => item.clientMessageId === event.clientMessageId);
        if (!sent) return;
        clearTimer(sent.clientMessageId);
        // 서버 메시지(MESSAGE 반향)가 오면 같은 번호로 바뀐다. 그 전까지는 내가 보낸 시각을 쓴다.
        queryClient.setQueryData<ChatMessagePages>(roomKey, (data) => upsertMessage(data, {
          messageId: event.messageId,
          senderId: me ?? '',
          message: sent.text,
          createdAt: sent.createdAt,
          clientMessageId: sent.clientMessageId,
        }));
        dispatch({ type: 'remove', clientMessageId: sent.clientMessageId });
        return;
      }
      default:
        return;
    }
  }, [queryClient, clearTimer]);

  const handleSendError = useCallback((error: ChatSocketError) => {
    // 서버 오류에는 어느 전송인지가 없다. 가장 먼저 보낸, 확인을 기다리는 메시지의 실패로 본다.
    const oldest = pendingRef.current.find((item) => item.status === 'sending');
    if (oldest) clearTimer(oldest.clientMessageId);
    dispatch({ type: 'failOldest', failure: sendFailureText(error) });
    if (error.errorCode === 'CHAT_ROOM_CLOSED') void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
  }, [queryClient, clearTimer]);

  const handleOpen = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
    void queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount() });
    void queryClient.invalidateQueries({ queryKey: [...chatKeys.all, 'messages'] });
    for (const item of pendingRef.current) {
      if (item.status === 'sending') transmit(item);
    }
  }, [queryClient, transmit]);

  useEffect(() => {
    const connection = createConnection({
      onEvent: handleEvent,
      onSendError: handleSendError,
      onOpen: handleOpen,
      onClose: () => {},
    });
    connectionRef.current = connection;
    connection.start();
    const offPause = appLifecycle.onPause(() => connection.stop());
    const offResume = appLifecycle.onResume(() => connection.start());
    const onOnline = () => connection.reconnect();
    window.addEventListener('online', onOnline);
    const pendingTimers = timers.current;
    return () => {
      offPause();
      offResume();
      window.removeEventListener('online', onOnline);
      connection.stop();
      connectionRef.current = null;
      pendingTimers.forEach((timer) => clearTimeout(timer));
      pendingTimers.clear();
    };
  }, [createConnection, handleEvent, handleSendError, handleOpen]);

  const value = useMemo<ChatSocketValue>(() => ({
    pending,
    send(roomId, text) {
      const message: PendingMessage = {
        clientMessageId: newClientMessageId(),
        roomId,
        text,
        createdAt: new Date().toISOString(),
        status: 'sending',
      };
      dispatch({ type: 'add', message });
      pendingRef.current = [...pendingRef.current, message];
      transmit(message);
    },
    retry(clientMessageId) {
      const message = pendingRef.current.find((item) => item.clientMessageId === clientMessageId);
      if (!message) return;
      dispatch({ type: 'retry', clientMessageId });
      transmit(message);
    },
    discard(clientMessageId) {
      clearTimer(clientMessageId);
      dispatch({ type: 'remove', clientMessageId });
    },
  }), [pending, transmit, clearTimer]);

  return <ChatSocketContext.Provider value={value}>{children}</ChatSocketContext.Provider>;
}

/** 채팅방 화면에서 쓰는 보내기. 연결 영역 밖(이룸봇만 쓰는 시험 등)이면 null. */
export function useChatSocket(): ChatSocketValue | null {
  return useContext(ChatSocketContext);
}
