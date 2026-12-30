import { http, HttpResponse, type HttpHandler } from 'msw';

import { createMswScheduleReviews, type MswScheduleReview } from '../fixtures/adminOperations';
import { denyUnlessAdmin, invalidInput } from './admin';
import { createServerScheduleFixtures, type ServerSchedule } from './dorm';
import { fail, ok } from './envelope';

// admin 생활관 일정 핸들러 (iaruok 담당). 서버 AdminCalendarController 흉내. 관리자 세션만 통과한다.
// 처음 데이터는 dorm 핸들러의 일정 픽스처와 같은 id라, 사용자용 목록에서 본 일정을 고치고 지울 수 있다.
// 다만 여기서 바꾼 내용은 사용자용 목록(GET /api/dormitory-schedules, dorm.ts)에는 반영되지 않는다.

const CATEGORIES = ['APPLICATION', 'RESULT', 'PAYMENT', 'MOVE_IN', 'MOVE_OUT', 'MATCHING', 'OTHER'];
const FIELDS = ['title', 'category', 'audience', 'description', 'allDay', 'startAt', 'endAt', 'noticeId'];
const OFFSET_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const DAY = 24 * 60 * 60 * 1000;
const KST_OFFSET = 9 * 60 * 60 * 1000;
const FIRST_CREATED_ID = 1001;

let schedules: ServerSchedule[] = createServerScheduleFixtures();
let nextScheduleId = FIRST_CREATED_ID;
let reviews: MswScheduleReview[] = createMswScheduleReviews();
let resolvedReviewIds = new Set<number>();

// 테스트마다 처음 데이터로 되돌린다(setup.ts).
export function resetMswAdminSchedules(): void {
  schedules = createServerScheduleFixtures();
  nextScheduleId = FIRST_CREATED_ID;
  reviews = createMswScheduleReviews();
  resolvedReviewIds = new Set();
}

// 관리자가 등록·수정한 결과. 사용자용 목록에는 반영되지 않으므로 테스트는 이것으로 확인한다.
export function getMswAdminSchedules(): readonly ServerSchedule[] {
  return schedules;
}

// 검토 목록을 바꾼다(쪽 넘김 시험 등). 테스트가 끝나면 resetMswAdminSchedules가 되돌린다.
export function setMswScheduleReviews(next: MswScheduleReview[]): void {
  reviews = next.map((item) => ({ ...item }));
  resolvedReviewIds = new Set();
}

// 관리자 화면 시험용: 사용자용 목록(GET /api/dormitory-schedules)이 관리자가 바꾼 일정을 주게 한다.
// server.use(adminSchedulesAsUserList)로 쓴다. 기간 [from, to)와 겹치는 일정만 준다(dorm 핸들러와 같은 규칙).
export const adminSchedulesAsUserList: HttpHandler = http.get('*/api/dormitory-schedules', ({ request }) => {
  const url = new URL(request.url);
  const fromAt = Date.parse(`${url.searchParams.get('from') ?? ''}T00:00:00+09:00`);
  const toAt = Date.parse(`${url.searchParams.get('to') ?? ''}T00:00:00+09:00`);
  if (Number.isNaN(fromAt) || Number.isNaN(toAt) || fromAt >= toAt) return invalidInput('from must be before to');
  const items = schedules.filter((item) => {
    const start = Date.parse(item.startAt);
    const end = item.endAt ? Date.parse(item.endAt) : null;
    return start < toAt && (end !== null ? end > fromAt : start >= fromAt);
  });
  return ok({ items });
});

const noContent = () => new HttpResponse(null, { status: 204 });
const isOptionalText = (value: unknown, max: number) => value == null || (typeof value === 'string' && value.length <= max);

// 서버 CalendarEventService 규칙: 종일 일정은 한국 시간 자정, 종료가 없으면 다음 날 자정, 종료는 시작보다 뒤.
function scheduleProblem(item: Record<string, unknown>): string | null {
  const { title, category, audience, description, allDay, startAt, endAt, noticeId } = item;
  const required = '필수 값과 최대 길이를 확인해주세요.';
  const format = '일정 필드의 형식이 올바르지 않습니다.';
  if (typeof title !== 'string' || !title.trim() || title.length > 200) return required;
  if (typeof category !== 'string' || !CATEGORIES.includes(category) || typeof allDay !== 'boolean') return required;
  if (!isOptionalText(audience, 200) || !isOptionalText(description, 5000)) return required;
  if (noticeId != null && !(typeof noticeId === 'number' && Number.isInteger(noticeId) && noticeId > 0)) return required;
  if (typeof startAt !== 'string' || !OFFSET_DATE_TIME.test(startAt)) return format;
  if (endAt != null && (typeof endAt !== 'string' || !OFFSET_DATE_TIME.test(endAt))) return format;
  const start = Date.parse(startAt);
  const end = typeof endAt === 'string' ? Date.parse(endAt) : null;
  const isKstMidnight = (at: number) => (at + KST_OFFSET) % DAY === 0;
  if (allDay && (!isKstMidnight(start) || (end !== null && !isKstMidnight(end)))) {
    return '종일 일정의 시작과 종료는 한국 시간 자정이어야 합니다.';
  }
  if (end !== null && end <= start) return '일정 종료는 시작보다 뒤여야 합니다.';
  return null;
}

// 종일 일정에 종료가 없으면 다음 날 한국 시간 자정으로 채운다.
function nextKstMidnight(startAt: string): string {
  const next = new Date(Date.parse(startAt) + DAY + KST_OFFSET).toISOString().slice(0, 10);
  return `${next}T00:00:00+09:00`;
}

function toSchedule(id: number, item: Record<string, unknown>, sourceType: ServerSchedule['sourceType']): ServerSchedule {
  const startAt = String(item.startAt);
  const endAt = typeof item.endAt === 'string' ? item.endAt : item.allDay === true ? nextKstMidnight(startAt) : null;
  const noticeId = typeof item.noticeId === 'number' ? item.noticeId : null;
  return {
    id,
    title: String(item.title).trim(),
    category: item.category as ServerSchedule['category'],
    audience: typeof item.audience === 'string' ? item.audience : null,
    description: typeof item.description === 'string' ? item.description : null,
    allDay: item.allDay === true,
    startAt,
    endAt,
    sourceType,
    noticeId,
    noticeUrl: noticeId ? `https://dormitory.example.test/notices/${noticeId}` : null,
  };
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

export const adminScheduleHandlers: HttpHandler[] = [
  http.post('*/api/admin/dormitory-schedules', async ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    const problem = body ? scheduleProblem(body) : '필수 값과 최대 길이를 확인해주세요.';
    if (problem || !body) return invalidInput(problem ?? undefined);
    const created = toSchedule(nextScheduleId++, body, 'MANUAL');
    schedules.push(created);
    return ok(created, 201);
  }),

  // 검토 목록(extractions)은 아래 :eventId보다 먼저 둔다. id 순으로 최대 50건, 검토를 마친 건은 빠진다.
  http.get('*/api/admin/dormitory-schedules/extractions', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const afterId = Number(new URL(request.url).searchParams.get('afterId') ?? '0');
    if (!Number.isInteger(afterId) || afterId < 0) return invalidInput('afterId는 0 이상이어야 합니다.');
    const items = reviews
      .filter((item) => item.id > afterId && !resolvedReviewIds.has(item.id))
      .sort((a, b) => a.id - b.id)
      .slice(0, 50);
    return ok({ items });
  }),

  // 이미 검토를 마친 건을 다시 보내도 성공한다.
  http.patch('*/api/admin/dormitory-schedules/extractions/:jobId', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const jobId = Number(params.jobId);
    if (!reviews.some((item) => item.id === jobId)) {
      return fail(404, 'CALENDAR_EXTRACTION_NOT_FOUND', '일정 검토 건을 찾을 수 없습니다.');
    }
    resolvedReviewIds.add(jobId);
    return noContent();
  }),

  // 바꿀 필드만 받는다. 선택 항목에 null을 보내면 지운다. 자동 등록(AI) 일정의 공지는 바꿀 수 없다.
  http.patch('*/api/admin/dormitory-schedules/:eventId', async ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    if (!body || Object.keys(body).length === 0 || Object.keys(body).some((key) => !FIELDS.includes(key))) {
      return invalidInput('수정 가능한 일정 필드만 입력해주세요.');
    }
    const index = schedules.findIndex((item) => item.id === Number(params.eventId));
    if (index < 0) return fail(404, 'CALENDAR_EVENT_NOT_FOUND', '달력 일정을 찾을 수 없습니다.');
    const current = schedules[index]!;
    if (current.sourceType === 'AI' && 'noticeId' in body && body.noticeId !== current.noticeId) {
      return invalidInput('자동 등록 일정의 원문 공지는 변경할 수 없습니다.');
    }
    // 종일 일정의 종료를 지우면(null) 서버처럼 다음 날 자정으로 다시 채운다.
    const merged: Record<string, unknown> = { ...current, ...body };
    const problem = scheduleProblem(merged);
    if (problem) return invalidInput(problem);
    const updated = toSchedule(current.id, merged, current.sourceType);
    schedules[index] = updated;
    return ok(updated);
  }),

  http.delete('*/api/admin/dormitory-schedules/:eventId', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const before = schedules.length;
    schedules = schedules.filter((item) => item.id !== Number(params.eventId));
    return schedules.length < before ? noContent() : fail(404, 'CALENDAR_EVENT_NOT_FOUND', '달력 일정을 찾을 수 없습니다.');
  }),
];
