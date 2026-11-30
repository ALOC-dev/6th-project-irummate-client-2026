import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

import { askChatbot, getChatRooms, getMessages, getTotalUnreadChatCount, markMessagesAsRead } from '../api/chatApi';
import { toChatMessage, toChatRoomSummary } from '../model/serverChat';
import type { ChatMessage, ChatRoomSummary } from '../model/types';

export const chatKeys = {
  all: ['chat'] as const,
  rooms: () => [...chatKeys.all, 'rooms'] as const,
  messages: (roomId: string) => [...chatKeys.all, 'messages', roomId] as const,
  unreadCount: () => [...chatKeys.all, 'unread-count'] as const,
};

export function useChatRooms(now: Date) {
  const query = useQuery({ queryKey: chatKeys.rooms(), queryFn: getChatRooms });
  const rooms = useMemo<ChatRoomSummary[]>(() => (query.data ?? []).map((room) => toChatRoomSummary(room, now)), [query.data, now]);
  return { ...query, rooms };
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

/** 이룸봇 대화. 서버에 기록이 없어 이 화면 안에서만 이어진다. */
export function useChatbot(roomId: string, greeting: ChatMessage[]) {
  const [messages, setMessages] = useState(greeting);
  const ask = useMutation({ mutationFn: askChatbot });
  const send = (text: string, sentAt: string) => {
    setMessages((current) => [...current, { id: `me-${Date.now()}`, roomId, sender: 'me', text, sentAt }]);
    ask.mutate(text, {
      onSuccess: (answer) => setMessages((current) => [
        ...current,
        { id: `bot-${Date.now()}`, roomId, sender: 'other', from: '이룸봇', text: answer || '답을 찾지 못했어요. 생활관 행정실에 문의해 주세요.', sentAt },
      ]),
      onError: () => setMessages((current) => [
        ...current,
        { id: `bot-${Date.now()}`, roomId, sender: 'system', text: '답변을 받지 못했어요. 잠시 후 다시 물어봐 주세요.', sentAt },
      ]),
    });
  };
  return { messages, send, answering: ask.isPending };
}
