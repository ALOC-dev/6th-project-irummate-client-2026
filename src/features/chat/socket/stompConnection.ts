// STOMP 연결(@stomp/stompjs). 서버는 /ws/chat에 SockJS를 켜 두었고, 앱은 SockJS의 순수 WebSocket 주소(/ws/chat/websocket)로 붙는다.
// 인증은 CONNECT 머리의 Authorization: Bearer 접근 토큰이다(서버 WebSocketConfig).
// 서버는 연결할 때 받은 토큰의 만료 시각이 지나면 그 연결로 이벤트를 보내지 않는다(ChatSocketSessions.allowsOutbound).
// 그래서 만료 1분 전에 스스로 끊고, 다시 연결하기 전에 토큰을 재발급한다.
import { Client, ReconnectionTimeMode } from '@stomp/stompjs';

import { parseChatError, parseChatEvent } from '../model/chatEvents';
import type { CreateChatConnection } from './chatConnection';

const EVENTS = '/user/queue/chat-events';
const ERRORS = '/user/queue/chat-errors';
const SEND = '/app/chat/send';

/** 만료까지 이만큼 남았으면 새 토큰으로 바꿔 연결한다. */
const EXPIRY_MARGIN_MS = 60_000;
const RETRY_MIN_MS = 1_000;
const RETRY_MAX_MS = 30_000;

export interface StompConnectionOptions {
  /** API 주소(https://…). ws(s)://…/ws/chat/websocket으로 바꿔 쓴다. */
  apiBaseUrl: string;
  /** 채팅 소켓 서버 주소(wss://… 또는 https://…). API 주소가 비어 있을 때만 쓴다. */
  socketUrl?: string;
  /** 지금 접근 토큰(메모리). 없으면 null */
  getToken: () => Promise<string | null>;
  /** 재발급. 401·403이면 통신 계층이 로그아웃시킨다. */
  refreshToken: () => Promise<string>;
}

/**
 * 채팅 WebSocket 주소. http는 ws, https는 wss로 바꾼다.
 * API 주소가 있으면(앱) 늘 그 서버로 붙어 API와 소켓이 다른 서버로 갈리지 않게 한다.
 * 웹은 API 주소를 비우고 Vercel 프록시를 쓰는데, 프록시는 WebSocket을 넘기지 못하므로 소켓 서버 주소로 바로 붙는다.
 */
export function chatSocketUrl(apiBaseUrl: string, socketUrl = ''): string {
  const base = (apiBaseUrl || socketUrl).replace(/\/+$/, '').replace(/^http/i, 'ws');
  return `${base}/ws/chat/websocket`;
}

/** 접근 토큰(JWT)의 만료 시각(ms). 읽을 수 없으면 null. 서명은 서버가 검사하므로 여기서는 시각만 본다. */
export function tokenExpiresAt(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const json: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    const exp = typeof json === 'object' && json !== null ? (json as { exp?: unknown }).exp : undefined;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function stompConnection(options: StompConnectionOptions): CreateChatConnection {
  return (handlers) => {
    let stopped = true;
    let refreshNext = false;
    let retryDelay = RETRY_MIN_MS;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;

    const client = new Client({
      brokerURL: chatSocketUrl(options.apiBaseUrl, options.socketUrl),
      reconnectDelay: RETRY_MIN_MS,
      maxReconnectDelay: RETRY_MAX_MS,
      reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
      connectionTimeout: 10_000,
      heartbeatIncoming: 20_000,
      heartbeatOutgoing: 20_000,
    });

    const clearTimers = () => {
      clearTimeout(retryTimer);
      clearTimeout(expiryTimer);
      retryTimer = undefined;
      expiryTimer = undefined;
    };

    const freshToken = async (): Promise<string> => {
      const current = await options.getToken();
      const expiresAt = current ? tokenExpiresAt(current) : null;
      const nearExpiry = expiresAt !== null && expiresAt - Date.now() < EXPIRY_MARGIN_MS;
      if (current && !refreshNext && !nearExpiry) return current;
      refreshNext = false;
      return options.refreshToken();
    };

    // 만료 1분 전에 끊는다. 라이브러리가 다시 연결하고, 그때 beforeConnect가 재발급한다.
    const scheduleExpiry = (token: string) => {
      clearTimeout(expiryTimer);
      const expiresAt = tokenExpiresAt(token);
      if (expiresAt === null) return;
      const delay = Math.max(expiresAt - Date.now() - EXPIRY_MARGIN_MS, RETRY_MIN_MS);
      expiryTimer = setTimeout(() => {
        refreshNext = true;
        client.forceDisconnect();
      }, delay);
    };

    client.beforeConnect = async () => {
      try {
        const token = await freshToken();
        if (stopped) return;
        client.connectHeaders = { Authorization: `Bearer ${token}` };
        scheduleExpiry(token);
      } catch {
        // 토큰을 받지 못했다(대개 네트워크). 여기서 던지면 라이브러리가 다시 연결하지 않으므로, 멈췄다가 직접 다시 시작한다.
        // 401·403이면 통신 계층이 로그아웃시키고, 이 연결은 채팅 영역이 사라지며 stop된다.
        await client.deactivate();
        if (stopped) return;
        retryTimer = setTimeout(() => client.activate(), retryDelay);
        retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
      }
    };

    client.onConnect = () => {
      retryDelay = RETRY_MIN_MS;
      client.subscribe(EVENTS, (frame) => {
        const event = parseChatEvent(frame.body);
        if (event) handlers.onEvent(event);
      });
      client.subscribe(ERRORS, (frame) => handlers.onSendError(parseChatError(frame.body)));
      handlers.onOpen();
    };

    // 연결 거절·연결 중 인증 실패(ERROR 프레임). 서버가 곧 연결을 닫고, 다시 연결할 때 토큰을 새로 받는다.
    client.onStompError = (frame) => {
      if (parseChatError(frame.body).errorCode === 'WEBSOCKET_UNAUTHORIZED') refreshNext = true;
    };

    client.onWebSocketClose = () => {
      clearTimeout(expiryTimer);
      handlers.onClose();
    };

    return {
      start() {
        stopped = false;
        client.activate();
      },
      stop() {
        stopped = true;
        clearTimers();
        void client.deactivate();
      },
      reconnect() {
        if (stopped || client.connected) return;
        clearTimeout(retryTimer);
        retryDelay = RETRY_MIN_MS;
        // 다시 연결을 기다리는 중이면 기다림을 버리고 바로 붙는다.
        void client.deactivate();
        client.activate();
      },
      send(frame) {
        if (!client.connected) return false;
        client.publish({ destination: SEND, body: JSON.stringify(frame), headers: { 'content-type': 'application/json' } });
        return true;
      },
    };
  };
}
