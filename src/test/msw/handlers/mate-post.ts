import { http, type HttpHandler } from 'msw';

import { isUuid, mockRecruitmentId } from '../fixtures/recruitmentId';
import { mswUserId } from '../fixtures/session';
import { DAY, HOUR, MINUTE, serverTimeFromNow, toServerDateTime } from '../fixtures/serverTime';
import { isMswBlocked } from './block';
import { fail, ok } from './envelope';

// mate-post 핸들러 (uukdo 담당). 이 feature 담당자만 이 파일을 고친다.
// 서버 Recruitment*Controller 흉내: 목록(최신순·마감 임박순, 커서)·즐겨찾기 목록·상세·작성·참여·취소·저장.
// 응답 모양은 서버 RecruitmentResponseDto 그대로다. 서버 규칙 중 화면에 보이는 것만 따라 한다:
// 작성자는 정원에 포함(요청 인원 + 1), 마감은 활동 30분 전, 활동은 1시간 뒤부터, 공동구매는 금액 필수.

type Category = 'MEAL' | 'HOBBY' | 'GROUP_BUY' | 'OTHER';
type Participating = 'MINE' | 'JOINED' | 'LEFT' | 'REMOVED' | 'NONE';

export interface ServerRecruitment {
  recruitmentId: string;
  title: string;
  category: Category;
  status: 'OPEN' | 'CLOSED' | 'CANCELLED' | 'ENDED';
  visibility: 'VISIBLE' | 'HIDDEN';
  /** 서버처럼 암호화된 사용자 번호(글자) */
  authorId: string;
  /** 작성자가 탈퇴하면 서버가 null로 비운다(서버 #40). */
  authorNickname: string | null;
  authorWithdrawn: boolean;
  place: string | null;
  activityAt: string;
  deadlineAt: string;
  priceType: 'FIXED' | 'SPLIT' | null;
  amount: number | null;
  estimatedFee: number | null;
  nowParticipants: number;
  maxParticipants: number;
  full: boolean;
  createdAt: string;
  participating: Participating;
  joinable: boolean;
  bookmarked: boolean;
}

interface Stored extends ServerRecruitment {
  bookmarkedAt: string | null;
  /** 즐겨찾기 기록 번호. 서버의 즐겨찾기 커서 ID는 모집 글 UUID가 아니라 이 숫자다. */
  bookmarkId: number | null;
}

// 내 사용자 번호. 세션 가짜 응답의 로그인 사용자와 같다.
const ME = mswUserId;

// 다음 정시 기준으로 hours시간 뒤(활동 일시). 마감은 서버처럼 30분 전이다.
function activityIn(hours: number, now: Date): Date {
  const date = new Date(now.getTime() + hours * HOUR);
  date.setMinutes(0, 0, 0);
  return date;
}

function post(
  id: number,
  fields: Pick<ServerRecruitment, 'title' | 'category' | 'authorNickname' | 'nowParticipants' | 'maxParticipants'>
    & Partial<ServerRecruitment> & { activityInHours: number; createdMinutesAgo: number },
  now: Date,
): Stored {
  const { activityInHours, createdMinutesAgo, ...rest } = fields;
  const activity = activityIn(activityInHours, now);
  return {
    recruitmentId: mockRecruitmentId(id),
    status: 'OPEN',
    visibility: 'VISIBLE',
    authorId: `u-author-${id}`,
    authorWithdrawn: false,
    place: null,
    priceType: null,
    amount: null,
    estimatedFee: null,
    full: rest.nowParticipants >= rest.maxParticipants,
    participating: 'NONE',
    joinable: rest.nowParticipants < rest.maxParticipants,
    bookmarked: false,
    bookmarkedAt: null,
    bookmarkId: null,
    activityAt: toServerDateTime(activity),
    deadlineAt: toServerDateTime(new Date(activity.getTime() - 30 * MINUTE)),
    createdAt: serverTimeFromNow(-createdMinutesAgo * MINUTE, now),
    ...rest,
  };
}

/** 시안의 모집 글 6건(서버 모양). 다섯째 글은 작성자가 탈퇴한 글, 마지막 글은 인원이 다 찬 글이다. */
export function createServerRecruitmentFixtures(now: Date = new Date()): Stored[] {
  return [
    post(1, { title: '오늘 저녁 학식 같이 드실 분', category: 'MEAL', authorNickname: '민지', place: '생활관 1층 로비', nowParticipants: 2, maxParticipants: 4, activityInHours: 5, createdMinutesAgo: 10 }, now),
    post(2, { title: '생수 2L 24병 나눠 사요', category: 'GROUP_BUY', authorNickname: '도윤', priceType: 'SPLIT', amount: 19200, nowParticipants: 5, maxParticipants: 6, activityInHours: 30, createdMinutesAgo: 32 }, now),
    post(3, { title: '주말 한강 러닝 크루 모집', category: 'HOBBY', authorNickname: '태린', place: '정문 집합', nowParticipants: 3, maxParticipants: 8, activityInHours: 3 * 24, createdMinutesAgo: 60 }, now),
    post(4, { title: '치킨 반반 나눠 드실 분 (야식)', category: 'MEAL', authorNickname: 'Sora', place: '한빛관 휴게실', nowParticipants: 1, maxParticipants: 2, activityInHours: 8, createdMinutesAgo: 120 }, now),
    post(5, { title: '보드게임 같이 해요', category: 'HOBBY', authorNickname: null, authorWithdrawn: true, place: '생활관 세미나실', nowParticipants: 4, maxParticipants: 6, activityInHours: 4 * 24, createdMinutesAgo: 26 * 60 }, now),
    post(6, { title: '휴지 30롤 공구 (마감)', category: 'GROUP_BUY', authorNickname: '수아', priceType: 'SPLIT', amount: 17400, nowParticipants: 6, maxParticipants: 6, status: 'CLOSED', activityInHours: 30, createdMinutesAgo: 50 * 60 }, now),
  ];
}

let posts: Stored[] | null = null;
let nextId = 1000;
let nextBookmarkId = 1;

function store(): Stored[] {
  posts ??= createServerRecruitmentFixtures();
  return posts;
}

/** 테스트마다 처음 상태로 돌린다. */
export function resetMatePostMock(seed?: Stored[]): void {
  posts = seed ? seed.map((item) => ({ ...item })) : null;
  nextId = 1000;
  nextBookmarkId = 1;
}

export function getMatePostMock(): ServerRecruitment[] {
  return store().map(({ bookmarkedAt: _bookmarkedAt, bookmarkId: _bookmarkId, ...rest }) => ({ ...rest }));
}

// 서버의 1인 예상 금액: FIXED는 그대로, SPLIT은 (참여할 수 있으면 나를 더한) 인원으로 나눠 올림.
function withFee(item: Stored): ServerRecruitment {
  const { bookmarkedAt: _bookmarkedAt, bookmarkId: _bookmarkId, ...rest } = item;
  let estimatedFee: number | null = null;
  if (item.category === 'GROUP_BUY' && item.priceType && item.amount) {
    const count = item.nowParticipants + (item.joinable ? 1 : 0);
    estimatedFee = item.priceType === 'FIXED' ? item.amount : Math.ceil(item.amount / Math.max(count, 1));
  }
  return { ...rest, estimatedFee };
}

function findPost(id: unknown): Stored | undefined {
  return store().find((item) => item.recruitmentId === id);
}

function refresh(item: Stored): void {
  item.full = item.nowParticipants >= item.maxParticipants;
  if (item.full && item.status === 'OPEN') item.status = 'CLOSED';
  if (!item.full && item.status === 'CLOSED') item.status = 'OPEN';
  item.joinable = item.status === 'OPEN' && !item.full && item.participating !== 'MINE'
    && item.participating !== 'JOINED' && item.participating !== 'REMOVED';
}

function page<T extends Stored>(items: T[], size: number, cursorOf: (item: T) => Record<string, unknown>) {
  const hasNext = items.length > size;
  const chosen = items.slice(0, size);
  const last = chosen.at(-1);
  return { items: chosen.map(withFee), hasNext, nextCursor: hasNext && last ? cursorOf(last) : null };
}

function badSize(size: number) {
  return Number.isNaN(size) || size < 1 || size > 50;
}

export const matePostHandlers: HttpHandler[] = [
  http.get('*/api/recruitments/bookmarks/me', ({ request }) => {
    const url = new URL(request.url);
    const size = Number(url.searchParams.get('size') ?? 10);
    const cursorAt = url.searchParams.get('cursorBookmarkedAt');
    const cursorId = Number(url.searchParams.get('cursorId'));
    if (badSize(size) || Number.isNaN(cursorId)) return fail(400, 'INVALID_INPUT', '잘못된 요청입니다.');
    const saved = store()
      .filter((item) => item.bookmarked && item.bookmarkedAt)
      .sort((a, b) => (b.bookmarkedAt ?? '').localeCompare(a.bookmarkedAt ?? '') || (b.bookmarkId ?? 0) - (a.bookmarkId ?? 0))
      .filter((item) => !cursorAt || (item.bookmarkedAt ?? '') < cursorAt
        || (item.bookmarkedAt === cursorAt && (item.bookmarkId ?? 0) < cursorId));
    return ok(page(saved, size, (item) => ({ bookmarkedAt: item.bookmarkedAt, id: item.bookmarkId })));
  }),

  http.get('*/api/recruitments', ({ request }) => {
    const url = new URL(request.url);
    const sort = url.searchParams.get('sort') ?? 'LATEST';
    const category = url.searchParams.get('category');
    const size = Number(url.searchParams.get('size') ?? 10);
    const cursorId = url.searchParams.get('cursorId') ?? '';
    if (badSize(size) || (cursorId && !isUuid(cursorId))) return fail(400, 'INVALID_INPUT', '잘못된 요청입니다.');
    const visible = store().filter((item) => item.visibility === 'VISIBLE' && !isMswBlocked(item.authorId) && (!category || item.category === category));

    if (sort === 'CLOSING_SOON') {
      const now = serverTimeFromNow(0);
      const until = serverTimeFromNow(DAY);
      const cursorAt = url.searchParams.get('cursorDeadlineAt');
      const closing = visible
        .filter((item) => item.status === 'OPEN' && item.deadlineAt > now && item.deadlineAt <= until)
        .sort((a, b) => a.deadlineAt.localeCompare(b.deadlineAt) || b.recruitmentId.localeCompare(a.recruitmentId))
        .filter((item) => !cursorAt || item.deadlineAt > cursorAt || (item.deadlineAt === cursorAt && item.recruitmentId < cursorId));
      return ok(page(closing, size, (item) => ({ deadlineAt: item.deadlineAt, id: item.recruitmentId })));
    }

    const cursorAt = url.searchParams.get('cursorCreatedAt');
    const latest = visible
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.recruitmentId.localeCompare(a.recruitmentId))
      .filter((item) => !cursorAt || item.createdAt < cursorAt || (item.createdAt === cursorAt && item.recruitmentId < cursorId));
    return ok(page(latest, size, (item) => ({ createdAt: item.createdAt, id: item.recruitmentId })));
  }),

  http.get('*/api/recruitments/:recruitmentId', ({ params }) => {
    const item = findPost(params.recruitmentId);
    if (!item) return fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.');
    return ok(withFee(item));
  }),

  http.post('*/api/recruitments', async ({ request }) => {
    const body = (await request.json()) as {
      category?: Category; title?: string; place?: string; activityAt?: string;
      maxParticipants?: number; priceType?: 'FIXED' | 'SPLIT'; amount?: number;
    };
    const title = body.title?.trim();
    if (!body.category || !title || !body.activityAt || !body.maxParticipants || body.maxParticipants < 1) {
      return fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.');
    }
    if (body.activityAt < serverTimeFromNow(HOUR)) {
      return fail(400, 'INVALID_RECRUITMENT_PERIOD', '활동 일시는 지금부터 1시간 뒤부터 정할 수 있습니다.');
    }
    const groupBuy = body.category === 'GROUP_BUY';
    if (groupBuy ? !body.priceType || !body.amount || body.amount <= 0 : body.priceType || body.amount) {
      return fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.');
    }
    const activity = new Date(body.activityAt);
    const created: Stored = {
      recruitmentId: mockRecruitmentId(nextId++),
      title,
      category: body.category,
      status: 'OPEN',
      visibility: 'VISIBLE',
      authorId: ME,
      authorNickname: '테스트',
      authorWithdrawn: false,
      place: body.place?.trim() || null,
      activityAt: body.activityAt,
      deadlineAt: toServerDateTime(new Date(activity.getTime() - 30 * MINUTE)),
      priceType: body.priceType ?? null,
      amount: body.amount ?? null,
      estimatedFee: null,
      nowParticipants: 1,
      maxParticipants: body.maxParticipants + 1,
      full: false,
      createdAt: serverTimeFromNow(0),
      participating: 'MINE',
      joinable: false,
      bookmarked: false,
      bookmarkedAt: null, bookmarkId: null,
    };
    store().unshift(created);
    return ok({ recruitmentId: created.recruitmentId, status: created.status, createdAt: created.createdAt }, 201);
  }),

  http.post('*/api/recruitments/:recruitmentId/participants', ({ params }) => {
    const item = findPost(params.recruitmentId);
    if (!item) return fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.');
    if (item.participating === 'MINE' || item.participating === 'JOINED') {
      return fail(409, 'ALREADY_JOINED', '이미 참여한 모집입니다.');
    }
    if (!item.joinable) return fail(409, 'RECRUITMENT_NOT_JOINABLE', '참여할 수 없는 모집입니다.');
    item.participating = 'JOINED';
    item.nowParticipants += 1;
    refresh(item);
    return ok(null);
  }),

  http.delete('*/api/recruitments/:recruitmentId/participants/me', ({ params }) => {
    const item = findPost(params.recruitmentId);
    if (!item) return fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.');
    if (item.participating !== 'JOINED') return fail(409, 'NOT_PARTICIPANT', '참여 중인 모집이 아닙니다.');
    item.participating = 'LEFT';
    item.nowParticipants -= 1;
    refresh(item);
    return ok({ recruitmentId: item.recruitmentId, participating: item.participating, nowParticipants: item.nowParticipants, maxParticipants: item.maxParticipants, status: item.status, joinable: item.joinable });
  }),

  http.put('*/api/recruitments/:recruitmentId/bookmark', ({ params }) => {
    const item = findPost(params.recruitmentId);
    if (!item) return fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.');
    if (!item.bookmarked) {
      item.bookmarked = true;
      item.bookmarkedAt = serverTimeFromNow(0);
      item.bookmarkId = nextBookmarkId++;
    }
    return ok(null);
  }),

  http.delete('*/api/recruitments/:recruitmentId/bookmark', ({ params }) => {
    const item = findPost(params.recruitmentId);
    if (!item) return fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.');
    item.bookmarked = false;
    item.bookmarkedAt = null;
    item.bookmarkId = null;
    return ok(null);
  }),
];
