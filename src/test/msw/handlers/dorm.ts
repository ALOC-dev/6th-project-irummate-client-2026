import { http, type HttpHandler } from 'msw';

import { fail, ok } from './envelope';

// dorm 핸들러 (uukdo 담당). 이 feature 담당자만 이 파일을 고친다.
// 서버 NoticeController 흉내: GET /api/notices(게시일 최신순, page는 0부터). 응답 모양은 서버 NoticesResponseDto 그대로다.
// 생활관 일정 API는 서버에 아직 없다(서버 feature/calendar 작업 중).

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

let notices: ServerNotice[] | null = null;

export function resetDormMock(seed?: ServerNotice[]): void {
  notices = seed ? seed.map((item) => ({ ...item })) : null;
}

export const dormHandlers: HttpHandler[] = [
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
