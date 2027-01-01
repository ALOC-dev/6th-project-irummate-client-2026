import { http, type HttpHandler } from 'msw';

import { mockRecruitmentId } from '../fixtures/recruitmentId';
import { HOUR, serverDaysAgo, serverTimeFromNow } from '../fixtures/serverTime';
import { fail, ok } from './envelope';

// notification 핸들러.
// 서버 NotificationController 흉내: 목록(커서)·읽음·안 읽은 개수·푸시 설정 조회·변경.
// 항목 모양은 서버 코드(NotificationResponses.Item) 그대로다. 대상(targetType) 이름 중
// USER·RECRUITMENT·CHAT_ROOM은 백엔드에 전달할 제안값이다(서버는 아직 관리자 공지만 만든다).

export interface ServerNotificationItem {
  id: number;
  category: 'MATCHING' | 'MATE' | 'DORM_NOTICE' | 'CERTIFICATION' | 'RECRUITMENT' | 'ADMIN_NOTICE' | 'CHAT';
  type: string;
  title: string;
  body: string;
  targetType: string;
  targetId: string | null;
  createdAt: string;
  readAt: string | null;
}

type PushPreferences = {
  paused: boolean;
  chat: boolean;
  matching: boolean;
  mate: boolean;
  dormNotice: boolean;
  certification: boolean;
  recruitment: boolean;
  adminNotice: boolean;
};

const DEFAULT_PREFERENCES: PushPreferences = {
  paused: false,
  chat: true,
  matching: true,
  mate: true,
  dormNotice: true,
  certification: true,
  recruitment: true,
  adminNotice: true,
};

/** 시안의 알림 5건(서버 모양). 시각은 now를 기준으로 만든다. */
export function createServerNotificationFixtures(now: Date = new Date()): ServerNotificationItem[] {
  return [
    {
      id: 1,
      category: 'MATCHING',
      type: 'MATCH_REQUESTED',
      title: '새 매칭 요청이 왔어요',
      body: '생활 패턴이 92% 맞는 메이트예요.',
      targetType: 'USER',
      targetId: '7',
      createdAt: serverTimeFromNow(-HOUR, now),
      readAt: null,
    },
    {
      id: 2,
      category: 'RECRUITMENT',
      type: 'RECRUITMENT_FULL',
      title: '모집 인원이 다 찼어요',
      body: '[택시] 청량리역 → 생활관 · 4/4명',
      targetType: 'RECRUITMENT',
      targetId: mockRecruitmentId(101),
      createdAt: serverTimeFromNow(-2 * HOUR, now),
      readAt: null,
    },
    {
      id: 3,
      category: 'DORM_NOTICE',
      type: 'DORM_NOTICE_PUBLISHED',
      title: '[생활관] 동절기 난방 점검 안내',
      body: '11월 24일(월) 10–12시에 호실 점검이 있어요.',
      targetType: 'NOTICE',
      targetId: null,
      createdAt: serverDaysAgo(1, 15, now),
      readAt: serverDaysAgo(1, 16, now),
    },
    {
      id: 4,
      category: 'RECRUITMENT',
      type: 'RECRUITMENT_JOINED',
      title: '새 참여 신청이 있어요',
      body: '이민준 님이 [배달] 치킨 모집에 참여했어요',
      targetType: 'RECRUITMENT',
      targetId: mockRecruitmentId(102),
      createdAt: serverDaysAgo(2, 19, now),
      readAt: serverDaysAgo(2, 20, now),
    },
    {
      id: 5,
      category: 'RECRUITMENT',
      type: 'RECRUITMENT_CLOSED',
      title: '모집이 마감됐어요',
      body: '[공구] 생수 2L 묶음 모집이 끝났어요',
      targetType: 'RECRUITMENT',
      targetId: mockRecruitmentId(103),
      createdAt: serverDaysAgo(5, 12, now),
      readAt: serverDaysAgo(5, 13, now),
    },
  ];
}

let items: ServerNotificationItem[] | null = null;
let preferences: PushPreferences = { ...DEFAULT_PREFERENCES };

function store(): ServerNotificationItem[] {
  items ??= createServerNotificationFixtures();
  return items;
}

/** 테스트마다 처음 상태로 돌린다. 시각을 맞추려면 직접 넣는다. */
export function resetNotificationMock(seed?: ServerNotificationItem[]): void {
  items = seed ? seed.map((item) => ({ ...item })) : null;
  preferences = { ...DEFAULT_PREFERENCES };
}

export function getNotificationMockPreferences(): PushPreferences {
  return { ...preferences };
}

// 서버와 같은 순서: 최신순, 같은 시각이면 번호 큰 것 먼저. 채팅은 목록에 넣지 않는다.
function sorted(): ServerNotificationItem[] {
  return store()
    .filter((item) => item.category !== 'CHAT')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

// 기기 토큰 등록·해제(PushDeviceController). 서버처럼 본문 없이 성공만 돌려준다.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const notificationHandlers: HttpHandler[] = [
  http.put('*/api/push-tokens/:installationId', async ({ params, request }) => {
    const body = (await request.json()) as { token?: unknown; platform?: unknown } | null;
    if (!UUID_PATTERN.test(String(params.installationId))) return fail(400, 'INVALID_INPUT', '설치 번호가 올바르지 않습니다.');
    if (typeof body?.token !== 'string' || !body.token || (body.platform !== 'ANDROID' && body.platform !== 'IOS')) {
      return fail(400, 'INVALID_INPUT', '기기 토큰이 올바르지 않습니다.');
    }
    return ok(null);
  }),
  http.delete('*/api/push-tokens/:installationId', () => ok(null)),

  http.get('*/api/notifications/unread-count', () =>
    ok({ totalUnreadCount: store().filter((item) => item.readAt === null).length })),

  http.get('*/api/notifications/preferences', () => ok(preferences)),

  http.patch('*/api/notifications/preferences', async ({ request }) => {
    const patch = (await request.json()) as Partial<PushPreferences>;
    for (const [key, value] of Object.entries(patch)) {
      if (key in preferences && typeof value === 'boolean') preferences[key as keyof PushPreferences] = value;
    }
    return ok(preferences);
  }),

  http.patch('*/api/notifications/:notificationId/read', ({ params }) => {
    const item = store().find((entry) => String(entry.id) === params.notificationId);
    if (!item) return fail(404, 'NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다.');
    item.readAt ??= serverTimeFromNow(0);
    return ok(null);
  }),

  http.get('*/api/notifications', ({ request }) => {
    const url = new URL(request.url);
    const size = Number(url.searchParams.get('size') ?? 10);
    const cursorAt = url.searchParams.get('cursorCreatedAt');
    const cursorId = url.searchParams.get('cursorId');
    if ((cursorAt === null) !== (cursorId === null) || size < 1 || size > 50) {
      return fail(400, 'INVALID_INPUT', '잘못된 요청입니다.');
    }
    const all = sorted();
    const start = cursorAt === null
      ? 0
      : all.findIndex((item) => item.createdAt < cursorAt || (item.createdAt === cursorAt && item.id < Number(cursorId)));
    const rest = start < 0 ? [] : all.slice(start);
    const page = rest.slice(0, size);
    const hasNext = rest.length > size;
    const last = page.at(-1);
    return ok({
      items: page,
      hasNext,
      nextCursor: hasNext && last ? { createdAt: last.createdAt, id: last.id } : null,
    });
  }),
];
