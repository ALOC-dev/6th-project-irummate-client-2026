import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isAppError } from '@shared/api';

import { agreeFaqConsent, askChatbot, findFaqConsent, getChatRooms, getMessages, getTotalUnreadChatCount, markMessagesAsRead } from '../api/chatApi';
import { BOT_HISTORY_LIMIT, botHistory, type BotHistoryItem } from '../model/botHistory';
import { FAQ_CONSENT_REQUIRED_CODE } from '../model/faqConsent';
import { BOT_GREETING, BOT_ROOM } from '../model/fixtures';
import { findMatchRoomId, formatMessageTime, toChatMessage, toChatRoomSummary } from '../model/serverChat';
import type { ChatMessage, ChatRoomSummary } from '../model/types';

export const chatKeys = {
  all: ['chat'] as const,
  rooms: () => [...chatKeys.all, 'rooms'] as const,
  messages: (roomId: string) => [...chatKeys.all, 'messages', roomId] as const,
  unreadCount: () => [...chatKeys.all, 'unread-count'] as const,
  // 이룸봇 질문 전송 동의 여부(GET /api/privacy/consents/me의 FAQ_OPENAI_TRANSFER)
  faqConsent: () => [...chatKeys.all, 'faq-consent'] as const,
  // 이 기기에 남긴 이룸봇 대화
  botHistory: (userId: string | null) => [...chatKeys.all, 'bot-history', userId] as const,
};

export function useChatRooms(now: Date) {
  const query = useQuery({ queryKey: chatKeys.rooms(), queryFn: getChatRooms });
  const rooms = useMemo<ChatRoomSummary[]>(() => (query.data ?? []).map((room) => toChatRoomSummary(room, now)), [query.data, now]);
  return { ...query, rooms };
}

/**
 * 매칭 상대(매칭 카드의 userId)와의 매칭 방 번호. 방 목록 쿼리를 같이 써서 요청이 늘지 않는다.
 * 목록에 아직 없거나(방금 매칭됨, 목록 갱신 전) 상대가 없으면 roomId는 null이다.
 */
export function useMatchChatRoomId(partnerId: string | null) {
  const query = useQuery({ queryKey: chatKeys.rooms(), queryFn: getChatRooms, enabled: Boolean(partnerId) });
  const roomId = useMemo(() => findMatchRoomId(query.data ?? [], partnerId), [query.data, partnerId]);
  return { roomId, isLoading: Boolean(partnerId) && query.isPending };
}

/** 이룸봇이 기억한 질문 전송 동의 여부를 버린다(MY에서 철회한 뒤). 다음 질문 때 서버에서 다시 읽는다. */
export function useForgetFaqConsent(): () => void {
  const queryClient = useQueryClient();
  return useCallback(() => void queryClient.invalidateQueries({ queryKey: chatKeys.faqConsent() }), [queryClient]);
}

/** 안 읽은 채팅 메시지 수(홈의 채팅 버튼 점 등). */
export function useUnreadChatCount() {
  return useQuery({ queryKey: chatKeys.unreadCount(), queryFn: getTotalUnreadChatCount });
}

/** 채팅방 메시지. 화면에는 오래된 것부터 보이고, 이전 대화는 fetchNextPage로 더 불러온다. */
export function useChatMessages(roomId: string, myUserId: string | null, enabled: boolean) {
  const query = useInfiniteQuery({
    queryKey: chatKeys.messages(roomId),
    queryFn: ({ pageParam }) => getMessages(roomId, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) => {
      if (!lastPage.hasNext) return null;
      const oldest = lastPage.messages.at(-1)?.messageId;
      return oldest ?? null;
    },
    enabled,
  });
  const messages = useMemo<ChatMessage[]>(
    () => (query.data?.pages ?? []).flatMap((page) => page.messages)
      .map((message) => toChatMessage(message, roomId, myUserId))
      .reverse(),
    [query.data, roomId, myUserId],
  );
  const newestId = query.data?.pages[0]?.messages[0]?.messageId ?? null;
  return { ...query, messages, newestId };
}

/** 가장 최근 메시지까지 읽었다고 서버에 알린다. 같은 번호는 한 번만 보낸다. */
export function useMarkRoomRead(roomId: string, newestId: number | null) {
  const queryClient = useQueryClient();
  const sent = useRef<number | null>(null);
  const { mutate } = useMutation({
    mutationFn: (messageId: number) => markMessagesAsRead(roomId, messageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
      void queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount() });
    },
  });
  useEffect(() => {
    if (!newestId || sent.current === newestId) return;
    sent.current = newestId;
    mutate(newestId);
  }, [newestId, mutate]);
}

/** 저장한 대화 한 줄 → 화면 메시지 */
function toBotMessage(item: BotHistoryItem): ChatMessage {
  const message: ChatMessage = { ...item, roomId: BOT_ROOM.id, sentAt: formatMessageTime(item.createdAt) };
  if (item.sender === 'other') message.from = BOT_ROOM.name;
  return message;
}

const itemOf = (sender: BotHistoryItem['sender'], text: string): BotHistoryItem => {
  const now = new Date();
  return { id: `${sender}-${now.getTime()}`, sender, text, createdAt: now.toISOString() };
};

// 안내는 문장마다 줄을 바꾼다.
const ANSWER_FAILED = '답변을 받지 못했어요.\n잠시 후 다시 물어봐 주세요.';
// 이용 한도에 걸린 까닭(서버 429). 하루 한도는 한국 시간 자정에 풀려, 잠시 뒤가 아니라 내일 다시 묻게 한다.
const LIMIT_MESSAGES: Readonly<Record<string, string>> = {
  FAQ_USER_DAILY_LIMIT_EXCEEDED: '오늘 물어볼 수 있는 횟수를 다 썼어요.\n내일 다시 물어봐 주세요.',
  FAQ_RATE_LIMIT_EXCEEDED: '질문이 너무 빨라요.\n잠시 후 다시 물어봐 주세요.',
  FAQ_DAILY_LIMIT_EXCEEDED: '오늘은 이룸봇이 답할 수 있는 횟수가 끝났어요.\n내일 다시 물어봐 주세요.',
};
const failureItem = (error: unknown) =>
  itemOf('system', (isAppError(error) && error.code && LIMIT_MESSAGES[error.code]) || ANSWER_FAILED);

const CONSENT_SAVE_FAILED = '동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요';
const CONSENT_STATE_CHANGED = '동의 상태가 바뀌었어요. 내용을 확인한 뒤 다시 눌러 주세요';
const CONSENT_VERSION_CHANGED = '안내 문구가 바뀌었어요. 앱을 업데이트한 뒤 다시 시도해 주세요';

function consentErrorMessage(error: unknown): string {
  if (isAppError(error) && error.code === 'CONSENT_VERSION_CONFLICT') return CONSENT_VERSION_CHANGED;
  if (isAppError(error) && error.code === 'CONSENT_STATE_CHANGED') return CONSENT_STATE_CHANGED;
  if (isAppError(error) && error.kind === 'network') return error.message;
  return CONSENT_SAVE_FAILED;
}

/**
 * 이룸봇 대화. 서버에 기록이 없어 사용자별로 이 기기에 남긴다(model/botHistory). 로그아웃·탈퇴하면 지워진다.
 * 질문은 OpenAI로 전송되므로, 동의가 없으면 질문을 보관하고 안내(consentOpen)를 띄운다(서버 docs/faq-chatbot-app-integration.md).
 * 동의하고 보내면(agree) 동의를 저장한 뒤 보관한 질문을 보낸다. 취소(cancel)하면 동의도 질문도 보내지 않는다.
 */
export function useChatbot(userId: string | null) {
  const queryClient = useQueryClient();
  const historyKey = chatKeys.botHistory(userId);
  // 답을 기다리다 방을 나가도 답이 남게 화면 상태가 아니라 캐시에 두고, 바뀔 때마다 기기에 저장한다.
  const { data: items } = useQuery({
    queryKey: historyKey,
    queryFn: () => botHistory.read(userId),
    initialData: () => botHistory.read(userId),
    staleTime: Infinity,
  });
  const messages = useMemo(() => [BOT_GREETING, ...items.map(toBotMessage)], [items]);
  // 방에 들어올 때 이미 있던 대화. 나타나는 움직임 없이 그대로 보인다.
  const [restoredIds] = useState<ReadonlySet<string>>(() => new Set(items.map((item) => item.id)));
  const [pending, setPending] = useState<string | null>(null);
  const [answering, setAnswering] = useState(false);
  const [agreeing, setAgreeing] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const readItems = () => queryClient.getQueryData<BotHistoryItem[]>(historyKey) ?? botHistory.read(userId);
  const saveItems = (next: BotHistoryItem[]) => {
    const recent = next.slice(-BOT_HISTORY_LIMIT);
    queryClient.setQueryData(historyKey, recent);
    botHistory.write(userId, recent);
  };
  const append = (item: BotHistoryItem) => saveItems([...readItems(), item]);
  // 답을 기다리는 사이 로그아웃해 기록이 지워졌으면(질문이 없으면) 답을 다시 저장하지 않는다.
  const appendReply = (questionId: string, item: BotHistoryItem) => {
    if (readItems().some((saved) => saved.id === questionId)) append(item);
  };

  // 동의 여부는 한 번 읽으면 이 실행 동안 기억한다. MY에서 철회하면 useForgetFaqConsent가 버리고,
  // 다른 기기에서 철회했으면 질문 API가 403으로 알려 주고 그때 다시 묻는다.
  const hasConsent = () => queryClient.fetchQuery({ queryKey: chatKeys.faqConsent(), queryFn: findFaqConsent, staleTime: Infinity });

  // 질문을 보내고 답을 붙인다. 동의가 없다는 403이면 내 말풍선을 거두고 질문을 다시 보관한다.
  const ask = async (text: string, onSent: () => void) => {
    const question = itemOf('me', text);
    append(question);
    onSent();
    try {
      const answer = await askChatbot(text);
      appendReply(question.id, itemOf('other', answer || '답을 찾지 못했어요. 생활관 행정실에 문의해 주세요.'));
    } catch (error) {
      if (isAppError(error) && error.code === FAQ_CONSENT_REQUIRED_CODE) {
        queryClient.setQueryData(chatKeys.faqConsent(), false);
        saveItems(readItems().filter((item) => item.id !== question.id));
        setPending(text);
        return;
      }
      appendReply(question.id, failureItem(error));
    }
  };

  /** 질문 보내기. 질문이 나가면 onSent를 부른다(입력창 비우기). 동의가 필요하면 부르지 않고 안내를 띄운다. */
  const send = async (text: string, onSent: () => void) => {
    if (answering || agreeing || pending) return;
    setAnswering(true);
    try {
      let agreed: boolean;
      try {
        agreed = await hasConsent();
      } catch (error) {
        append(failureItem(error));
        return;
      }
      if (!agreed) {
        setConsentError(null);
        setPending(text);
        return;
      }
      await ask(text, onSent);
    } finally {
      setAnswering(false);
    }
  };

  /** 동의하고 보내기. 동의를 저장하지 못하면 안내를 열어 둔 채 오류 문구를 보인다. */
  const agree = async (onSent: () => void) => {
    if (!pending || agreeing) return;
    const question = pending;
    setAgreeing(true);
    setConsentError(null);
    try {
      await agreeFaqConsent();
    } catch (error) {
      setConsentError(consentErrorMessage(error));
      // 다른 기기에서 바뀌었을 수 있어 기억한 동의 여부를 버린다. 결정 번호는 다시 누를 때 새로 읽는다.
      void queryClient.invalidateQueries({ queryKey: chatKeys.faqConsent() });
      setAgreeing(false);
      return;
    }
    queryClient.setQueryData(chatKeys.faqConsent(), true);
    setPending(null);
    setAgreeing(false);
    setAnswering(true);
    try {
      await ask(question, onSent);
    } finally {
      setAnswering(false);
    }
  };

  /** 취소. 보관했던 질문 글을 돌려준다(입력창에 되돌리기). */
  const cancel = (): string | null => {
    if (agreeing) return null;
    const text = pending;
    setPending(null);
    setConsentError(null);
    return text;
  };

  return { messages, restoredIds, send, answering, consentOpen: pending !== null, agree, agreeing, consentError, cancel };
}
