import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import {
  fetchPushPreferences,
  fetchUnreadNotificationCount,
  listNotifications,
  markNotificationRead,
  updatePushPreferences,
} from '../api/notificationApi';
import { toNotificationItem, type ServerNotificationCursor, type ServerPushPreferences } from '../model/serverNotification';
import type { NotificationItem } from '../model/types';

export const notificationKeys = {
  all: ['notification'] as const,
  list: () => [...notificationKeys.all, 'list'] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  preferences: () => [...notificationKeys.all, 'preferences'] as const,
};

/** 알림 목록(최신순). 다음 쪽은 fetchNextPage로 더 불러온다. */
export function useNotificationList() {
  const query = useInfiniteQuery({
    queryKey: notificationKeys.list(),
    queryFn: ({ pageParam }) => listNotifications(pageParam),
    initialPageParam: null as ServerNotificationCursor | null,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.nextCursor : null),
  });
  const items = useMemo<NotificationItem[]>(
    () => (query.data?.pages ?? []).flatMap((page) => page.items)
      .map(toNotificationItem)
      .filter((item): item is NotificationItem => item !== null),
    [query.data],
  );
  return { ...query, items };
}

/** 안 읽은 알림 개수(홈 종의 빨간 점). */
export function useUnreadNotificationCount() {
  return useQuery({ queryKey: notificationKeys.unreadCount(), queryFn: fetchUnreadNotificationCount });
}

/**
 * 화면에 보인 안 읽은 알림을 서버에 읽음으로 알린다. 한 건에 한 번만 보낸다.
 * 이번에 보는 동안은 읽지 않음 점을 그대로 두고(목록을 다시 받지 않음), 개수만 다시 받는다.
 */
export function useMarkShownNotificationsRead(items: NotificationItem[]) {
  const queryClient = useQueryClient();
  const sent = useRef(new Set<string>());
  const { mutate } = useMutation({
    mutationFn: markNotificationRead,
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() }),
  });

  useEffect(() => {
    for (const item of items) {
      if (item.read || sent.current.has(item.id)) continue;
      sent.current.add(item.id);
      mutate(item.id);
    }
  }, [items, mutate]);

  // 화면을 떠나면 다음에 들어올 때 읽음 상태로 새로 받는다.
  useEffect(() => () => {
    if (sent.current.size > 0) void queryClient.invalidateQueries({ queryKey: notificationKeys.list() });
  }, [queryClient]);
}

export function usePushPreferences(enabled = true) {
  return useQuery({ queryKey: notificationKeys.preferences(), queryFn: fetchPushPreferences, enabled });
}

/**
 * 설정 변경: 먼저 화면에 반영하고, 실패하면 되돌린다.
 * 스위치를 연달아 누르면 앞 요청의 응답이 늦게 와서 뒤에 바꾼 값을 덮을 수 있으므로,
 * 서버 응답과 되돌리기는 가장 나중에 보낸 요청의 것만 화면에 반영한다.
 */
export function useUpdatePushPreferences({ onError }: { onError?: () => void } = {}) {
  const queryClient = useQueryClient();
  const key = notificationKeys.preferences();
  const latest = useRef(0);
  return useMutation({
    mutationFn: updatePushPreferences,
    onMutate: async (patch: ServerPushPreferences) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ServerPushPreferences>(key);
      queryClient.setQueryData<ServerPushPreferences>(key, { ...previous, ...patch });
      latest.current += 1;
      return { previous, order: latest.current };
    },
    onError: (_error, _patch, context) => {
      if (context?.order === latest.current && context.previous) queryClient.setQueryData(key, context.previous);
      onError?.();
    },
    onSuccess: (saved, _patch, context) => {
      if (context.order === latest.current) queryClient.setQueryData(key, saved);
    },
  });
}
