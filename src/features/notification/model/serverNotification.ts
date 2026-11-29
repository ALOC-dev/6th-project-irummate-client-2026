import { paths } from '@app/router/paths';
import type { components } from '@shared/api/generated/schema';

import type { NotificationAction, NotificationCategory, NotificationItem, NotificationPreferences } from './types';

// 서버 알림 분류. 생성 타입의 목록 응답은 서버의 다른 Page·Item과 이름이 겹쳐 잘못 잡혀 있어서
// 항목 모양은 서버 코드(NotificationResponses.Item)를 보고 여기에 적는다.
export type ServerNotificationCategory =
  | 'MATCHING'
  | 'MATE'
  | 'DORM_NOTICE'
  | 'CERTIFICATION'
  | 'RECRUITMENT'
  | 'ADMIN_NOTICE'
  | 'CHAT';

export interface ServerNotificationItem {
  id: number;
  category: ServerNotificationCategory;
  type: string;
  title: string;
  body: string;
  targetType: string;
  targetId: string | null;
  /** 한국 시각, 시간대 표시 없음(예: 2026-11-29T10:00:00) */
  createdAt: string;
  readAt: string | null;
}

export interface ServerNotificationCursor {
  createdAt: string;
  id: number;
}

export interface ServerNotificationPage {
  items: ServerNotificationItem[];
  hasNext: boolean;
  nextCursor: ServerNotificationCursor | null;
}

export type ServerPushPreferences = components['schemas']['PushPreferences'];

// 화면의 세 분류에 서버 분류를 묶는다. 채팅은 채팅 목록에서 보므로 목록에서 뺀다.
const CATEGORY: Record<ServerNotificationCategory, NotificationCategory | null> = {
  MATCHING: 'matching',
  MATE: 'mate',
  RECRUITMENT: 'mate',
  DORM_NOTICE: 'dorm',
  ADMIN_NOTICE: 'dorm',
  CERTIFICATION: 'dorm',
  CHAT: null,
};

// 알림이 가리키는 대상 → 이동 버튼. 서버가 아직 관리자 공지(NOTIFICATIONS)만 만들어서
// 나머지 대상 이름은 백엔드와 맞출 제안값이다.
function actionOf(targetType: string, targetId: string | null): NotificationAction | undefined {
  if (!targetId) return undefined;
  switch (targetType) {
    case 'USER':
      return { label: '프로필 보기', to: paths.mateProfile(targetId) };
    case 'RECRUITMENT':
      return { label: '모집 글 보기', to: paths.matePost(targetId) };
    case 'CHAT_ROOM':
      return { label: '채팅방 열기', to: paths.chatRoom(targetId) };
    default:
      return undefined;
  }
}

/** 서버 알림 한 건을 화면 모양으로 바꾼다. 화면에 두지 않는 분류(채팅)면 null. */
export function toNotificationItem(item: ServerNotificationItem): NotificationItem | null {
  const category = CATEGORY[item.category];
  if (!category) return null;
  return {
    id: String(item.id),
    category,
    title: item.title,
    body: item.body,
    createdAt: item.createdAt,
    read: item.readAt !== null,
    action: actionOf(item.targetType, item.targetId),
  };
}

/** 서버에 없는 마케팅·야간 혜택은 화면 값(local)을 그대로 쓴다. */
export function toNotificationPreferences(
  server: ServerPushPreferences,
  local: Pick<NotificationPreferences, 'marketing' | 'nightMarketing'>,
): NotificationPreferences {
  return {
    paused: server.paused ?? false,
    chat: server.chat ?? true,
    matching: server.matching ?? true,
    // 화면의 '매이트'(참여·마감)는 서버의 매이트·모집 알림 두 가지를 함께 켜고 끈다.
    mate: (server.mate ?? true) && (server.recruitment ?? true),
    dorm: server.dormNotice ?? true,
    marketing: local.marketing,
    nightMarketing: local.nightMarketing,
  };
}

/** 화면 값 → 서버 변경 요청. 바꾼 항목만 보낸다(빈 값은 서버가 그대로 둔다). */
export function toPushPreferencesPatch(
  key: keyof NotificationPreferences,
  value: boolean,
): ServerPushPreferences | null {
  switch (key) {
    case 'paused':
      return { paused: value };
    case 'chat':
      return { chat: value };
    case 'matching':
      return { matching: value };
    case 'mate':
      return { mate: value, recruitment: value };
    case 'dorm':
      return { dormNotice: value };
    case 'marketing':
    case 'nightMarketing':
      return null;
  }
}
