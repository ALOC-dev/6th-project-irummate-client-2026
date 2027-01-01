// 채팅 API(조회·읽음)와 챗봇 API. 경로와 함수 이름은 서버 ChatController·FaqChatController의 operationId에 맞춘다.
// 메시지 보내기는 서버가 실시간 연결(STOMP)로만 받아서 여기에 없다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import { FAQ_CONSENT_DOCUMENT_VERSION, FAQ_CONSENT_TYPE, readFaqConsentAgreed, readFaqConsentDecisionId } from '../model/faqConsent';
import type { ServerChatMessage, ServerChatRoom } from '../model/serverChat';

export const CHAT_MESSAGE_PAGE_SIZE = 30;

// GET /api/chat/rooms (operationId: getChatRooms)
export async function getChatRooms(): Promise<ServerChatRoom[]> {
  const response = await apiClient.get<ApiEnvelope<{ rooms?: ServerChatRoom[] } | null>>('/api/chat/rooms');
  return unwrap(response.data)?.rooms ?? [];
}

export interface ChatMessagePage {
  /** 최신 메시지 먼저(서버 순서) */
  messages: ServerChatMessage[];
  hasNext: boolean;
}

// GET /api/chat/rooms/{roomId}/messages (operationId: getMessages). cursor보다 오래된 메시지를 최신순으로 준다.
export async function getMessages(roomId: string, cursor: number | null): Promise<ChatMessagePage> {
  const response = await apiClient.get<ApiEnvelope<{ messages?: ServerChatMessage[]; hasNext?: boolean } | null>>(
    `/api/chat/rooms/${encodeURIComponent(roomId)}/messages`,
    { params: { size: CHAT_MESSAGE_PAGE_SIZE, ...(cursor ? { cursor } : {}) } },
  );
  const data = unwrap(response.data);
  return { messages: data?.messages ?? [], hasNext: data?.hasNext ?? false };
}

// PATCH /api/chat/rooms/{roomId}/read (operationId: markMessagesAsRead)
export async function markMessagesAsRead(roomId: string, lastReadMessageId: number): Promise<void> {
  await apiClient.patch(`/api/chat/rooms/${encodeURIComponent(roomId)}/read`, { lastReadMessageId });
}

// GET /api/chat/unread-count (operationId: getTotalUnreadCount)
export async function getTotalUnreadChatCount(): Promise<number> {
  const response = await apiClient.get<ApiEnvelope<{ totalUnreadCount?: number } | null>>('/api/chat/unread-count');
  return unwrap(response.data)?.totalUnreadCount ?? 0;
}

// POST /api/chatbot/ask (operationId: ask). 생활관 FAQ에서 답을 찾는다.
// 질문을 OpenAI로 보내는 동의가 없으면 403 FAQ_OPENAI_TRANSFER_CONSENT_REQUIRED(이때 서버는 질문을 보내지 않는다).
export async function askChatbot(question: string): Promise<string> {
  const response = await apiClient.post<ApiEnvelope<{ answer?: string } | null>>('/api/chatbot/ask', { question });
  return unwrap(response.data)?.answer ?? '';
}

// GET /api/privacy/consents/me (operationId: findMine) → 이룸봇 질문 전송에 동의했는지.
// 같은 API를 auth·terms도 부르지만 feature끼리 import할 수 없어 여기서 따로 읽는다.
async function findMyConsents(): Promise<unknown> {
  const response = await apiClient.get<ApiEnvelope<unknown>>('/api/privacy/consents/me');
  return unwrap(response.data);
}

export async function findFaqConsent(): Promise<boolean> {
  return readFaqConsentAgreed(await findMyConsents());
}

// PUT /api/privacy/consents/FAQ_OPENAI_TRANSFER (operationId: change). 성공은 204. 이미 같은 버전에 동의했으면 서버가 기록하지 않는다.
// 마지막 기록 번호(expectedDecisionId)는 보내기 직전에 읽는다. MY에서 철회한 뒤 다시 동의할 때 필요하다.
export async function agreeFaqConsent(): Promise<void> {
  const expectedDecisionId = readFaqConsentDecisionId(await findMyConsents());
  await apiClient.put(`/api/privacy/consents/${FAQ_CONSENT_TYPE}`, {
    action: 'AGREE',
    documentVersion: FAQ_CONSENT_DOCUMENT_VERSION,
    expectedDecisionId,
  });
}
