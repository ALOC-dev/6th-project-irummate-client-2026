import { http, type HttpHandler } from 'msw';

import { fail, ok } from './envelope';

// dorm 핸들러 (uukdo 담당). 이 feature 담당자만 이 파일을 고친다.
// 서버 NoticeController 흉내: GET /api/notices(게시일 최신순, page는 0부터). 응답 모양은 서버 NoticesResponseDto 그대로다.
// 서버 CalendarController 흉내: GET /api/dormitory-schedules?from=&to=(기간과 겹치는 일정). 응답 모양은 서버 CalendarEvent(OpenAPI 이름) 그대로다.

export interface ServerNotice {
  id: number;
  title: string;
  publishedAt: string;
  url: string;
}

const pad = (value: number) => String(value).padStart(2, '0');

function daysAgo(days: number, now: Date): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const TITLES: Array<[title: string, daysAgo: number]> = [
  ['[생활관] 2학기 룸메이트 신청 마감 안내', 0],
  ['공용 냉장고 정리의 날 — 이름 없는 식품은 폐기돼요', 1],
  ['생활관 3층 세탁기 점검 (10:00–14:00)', 3],
  ['생활관 가을 야식 파티 참가 신청', 5],
  ['외박 신청 방법 변경 안내 (앱 신청으로 전환)', 7],
  ['동계 잔류 신청 안내', 10],
];

/** 생활관 공지 6건(서버 모양). 게시일은 now를 기준으로 만든다. */
export function createServerNoticeFixtures(now: Date = new Date()): ServerNotice[] {
  return TITLES.map(([title, ago], index) => ({
    id: 100 - index,
    title,
    publishedAt: daysAgo(ago, now),
    url: `https://dormitory.uos.ac.kr/notice/${100 - index}`,
  }));
}

export interface ServerSchedule {
  id: number;
  title: string;
  category: 'APPLICATION' | 'RESULT' | 'PAYMENT' | 'MOVE_IN' | 'MOVE_OUT' | 'MATCHING' | 'OTHER';
  audience: string | null;
  description: string | null;
  allDay: boolean;
  startAt: string;
  endAt: string | null;
  sourceType: 'MANUAL' | 'AI';
  noticeId: number | null;
  noticeUrl: string | null;
}

type ScheduleRow = [
  category: ServerSchedule['category'],
  title: string,
  // 하루 종일이면 날짜만, 아니면 'YYYY-MM-DD HH:mm'
  start: string,
  // 하루 종일이면 마지막 날 다음 날, 아니면 끝 시각. 없으면 null
  end: string | null,
  description: string | null,
  audience?: string,
];

// 시안 일정(v1.6)을 서버 모양으로 옮긴 것
const SCHEDULE_ROWS: ScheduleRow[] = [
  ['MOVE_IN', '2학기 입사일', '2026-09-01 09:00', '2026-09-01 18:00', null, '각 생활관 1층'],
  ['OTHER', '공용 냉장고 정리의 날', '2026-09-30', '2026-10-01', '이름 없는 식품은 폐기돼요'],
  ['OTHER', '생활관 3층 세탁기 점검', '2026-10-01 10:00', '2026-10-01 14:00', '사용 불가'],
  ['MATCHING', '룸메이트 매칭 신청 마감', '2026-10-06 23:59', null, '앱에서 신청'],
  ['OTHER', '소방 대피 훈련', '2026-10-08 14:00', null, null, '전 호실'],
  ['OTHER', '정기 호실 점검', '2026-10-13 10:00', '2026-10-13 17:00', '부재 시 사감 동행'],
  ['PAYMENT', '생활관비 2차 납부 마감', '2026-10-15', '2026-10-16', '가상계좌 입금'],
  ['OTHER', '열람실 24시간 개방', '2026-10-20', '2026-10-25', '중간고사 기간'],
  ['OTHER', '가을 야식 파티', '2026-10-30 19:00', null, '생활관 라운지'],
  ['OTHER', '외박 신청 앱 전환', '2026-11-05', '2026-11-06', '기존 종이 신청 중단'],
  ['OTHER', '공용 냉장고 정리의 날', '2026-11-12', '2026-11-13', '이름 없는 식품은 폐기돼요'],
  ['APPLICATION', '동계 잔류 신청 시작', '2026-11-20', '2026-12-05', '앱에서 신청'],
  ['OTHER', '정기 호실 점검', '2026-11-27 10:00', '2026-11-27 17:00', null],
];

const seoul = (value: string) => (value.includes(' ') ? `${value.replace(' ', 'T')}:00+09:00` : `${value}T00:00:00+09:00`);

/** 생활관 일정(서버 모양) */
export function createServerScheduleFixtures(): ServerSchedule[] {
  return SCHEDULE_ROWS.map(([category, title, start, end, description, audience], index) => ({
    id: index + 1,
    title,
    category,
    audience: audience ?? null,
    description,
    allDay: !start.includes(' '),
    startAt: seoul(start),
    endAt: end ? seoul(end) : null,
    sourceType: 'MANUAL',
    noticeId: null,
    noticeUrl: null,
  }));
}

let notices: ServerNotice[] | null = null;
let schedules: ServerSchedule[] | null = null;

export function resetDormMock(seed?: ServerNotice[], scheduleSeed?: ServerSchedule[]): void {
  notices = seed ? seed.map((item) => ({ ...item })) : null;
  schedules = scheduleSeed ? scheduleSeed.map((item) => ({ ...item })) : null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const dormHandlers: HttpHandler[] = [
  // 서버와 같이 [from, to) 기간과 겹치는 일정만 준다. 끝이 없는 일정은 시작 시각이 기간 안이면 준다.
  http.get('*/api/dormitory-schedules', ({ request }) => {
    schedules ??= createServerScheduleFixtures();
    const url = new URL(request.url);
    const from = url.searchParams.get('from') ?? '';
    const to = url.searchParams.get('to') ?? '';
    if (!DATE.test(from) || !DATE.test(to) || from >= to) return fail(400, 'INVALID_INPUT', 'from must be before to');
    const fromAt = Date.parse(`${from}T00:00:00+09:00`);
    const toAt = Date.parse(`${to}T00:00:00+09:00`);
    const items = schedules.filter((item) => {
      const start = Date.parse(item.startAt);
      const end = item.endAt ? Date.parse(item.endAt) : null;
      return start < toAt && (end !== null ? end > fromAt : start >= fromAt);
    });
    return ok({ items });
  }),

  http.get('*/api/notices', ({ request }) => {
    notices ??= createServerNoticeFixtures();
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? 0);
    const size = Number(url.searchParams.get('size') ?? 10);
    if (page < 0 || size < 1 || size > 100) return fail(400, 'INVALID_INPUT', 'page must be nonnegative and size must be between 1 and 100');
    const sorted = [...notices].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.id - a.id);
    return ok({
      content: sorted.slice(page * size, page * size + size),
      page,
      size,
      totalElements: sorted.length,
      totalPages: Math.ceil(sorted.length / size),
    });
  }),
];
