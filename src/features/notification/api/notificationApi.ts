// 알림 API. 경로와 함수 이름은 서버 NotificationController의 operationId에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import type {
  ServerNotificationCursor,
  ServerNotificationPage,
  ServerPushPreferences,
} from '../model/serverNotification';

export const NOTIFICATION_PAGE_SIZE = 20;

// GET /api/notifications (operationId: list). 최신순, 커서는 마지막 항목의 시각·번호.
export async function listNotifications(cursor: ServerNotificationCursor | null): Promise<ServerNotificationPage> {
  const response = await apiClient.get<ApiEnvelope<ServerNotificationPage | null>>('/api/notifications', {
    params: {
      size: NOTIFICATION_PAGE_SIZE,
      ...(cursor ? { cursorCreatedAt: cursor.createdAt, cursorId: cursor.id } : {}),
    },
  });
  const page = unwrap(response.data);
  return {
    items: page?.items ?? [],
    hasNext: page?.hasNext ?? false,
    nextCursor: page?.hasNext ? (page.nextCursor ?? null) : null,
  };
}

// PATCH /api/notifications/{notificationId}/read (operationId: markRead)
export async function markNotificationRead(notificationId: string): Promise<void> {
  await apiClient.patch(`/api/notifications/${encodeURIComponent(notificationId)}/read`);
}

// GET /api/notifications/unread-count (operationId: unreadCount)
export async function fetchUnreadNotificationCount(): Promise<number> {
  const response = await apiClient.get<ApiEnvelope<{ totalUnreadCount?: number } | null>>('/api/notifications/unread-count');
  return unwrap(response.data)?.totalUnreadCount ?? 0;
}

// GET /api/notifications/preferences (operationId: preferences)
export async function fetchPushPreferences(): Promise<ServerPushPreferences> {
  const response = await apiClient.get<ApiEnvelope<ServerPushPreferences | null>>('/api/notifications/preferences');
  return unwrap(response.data) ?? {};
}

// PATCH /api/notifications/preferences (operationId: updatePreferences). 보낸 항목만 바뀌고 전체 설정이 돌아온다.
export async function updatePushPreferences(patch: ServerPushPreferences): Promise<ServerPushPreferences> {
  const response = await apiClient.patch<ApiEnvelope<ServerPushPreferences | null>>('/api/notifications/preferences', patch);
  return unwrap(response.data) ?? {};
}
