import { http, HttpResponse, type HttpHandler } from 'msw';

import {
  createMswAdminFaqs,
  createMswAdminReports,
  MSW_ADMIN_FAQ_SEED_COUNT,
  MSW_ADMIN_MISSING_RECRUITMENT_ID,
  type MswAdminFaq,
  type MswAdminReport,
} from '../fixtures/adminOperations';
import { denyUnlessAdmin, invalidInput, pageOf, readPage } from './admin';
import { fail, ok } from './envelope';
import { setMswMatchingPeriod } from './roommateSurvey';

// admin 운영 핸들러 (iaruok 담당). 서버 ReportController(관리자 부분)·MatchingConfigController(설정)·
// AdminFaqController·AdminNotificationController·AdminRecruitmentController 흉내. 관리자 세션만 통과한다(admin.ts의 denyUnlessAdmin).
// 생활관 일정은 adminSchedules.ts에 있다.

const REPORT_STATUSES = ['PENDING', 'REVIEWED', 'ACTION_TAKEN', 'DISMISSED'];
const FAQ_CATEGORIES = ['PAYMENT', 'FACILITY', 'ADMISSION', 'RULE', 'ROOMMATE'];
const FAQ_SOURCE_KEY = /^[a-z0-9][a-z0-9._-]{0,99}$/;
const MATCH_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KST_OFFSET = 9 * 60 * 60 * 1000;

interface MswAnnouncement {
  requestId: string;
  audience: 'ALL' | 'SELECTED';
  recipientIds: string[];
  title: string;
  body: string;
}

type FaqContent = Pick<MswAdminFaq, 'sourceKey' | 'category' | 'question' | 'answer'>;

let reports: MswAdminReport[] = createMswAdminReports();
let faqs: MswAdminFaq[] = createMswAdminFaqs();
let announcements: MswAnnouncement[] = [];
let hiddenRecruitmentIds = new Set<string>();

// 테스트마다 처음 데이터로 되돌린다(setup.ts).
export function resetMswAdminOperations(): void {
  reports = createMswAdminReports();
  faqs = createMswAdminFaqs();
  announcements = [];
  hiddenRecruitmentIds = new Set();
}

// FAQ 목록을 바꾼다. 빈 목록에서 기본 FAQ 넣기를 시험할 때 쓴다.
export function setMswAdminFaqs(next: MswAdminFaq[]): void {
  faqs = next;
}

// 관리자가 숨긴 모집글 ID
export function getMswHiddenRecruitmentIds(): ReadonlySet<string> {
  return hiddenRecruitmentIds;
}

// 접수된 공지(같은 requestId는 한 번만 남는다). 발송 화면 테스트가 확인한다.
export function getMswAnnouncements(): readonly MswAnnouncement[] {
  return announcements;
}

const noContent = () => new HttpResponse(null, { status: 204 });
const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= max;
const isOptionalText = (value: unknown, max: number) => value == null || (typeof value === 'string' && value.length <= max);

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

function nowKst(): string {
  return new Date(Date.now() + KST_OFFSET).toISOString().slice(0, 19);
}

function isFaqContent(item: unknown): item is FaqContent {
  if (typeof item !== 'object' || item === null) return false;
  const { sourceKey, category, question, answer } = item as Record<string, unknown>;
  return typeof sourceKey === 'string' && FAQ_SOURCE_KEY.test(sourceKey)
    && typeof category === 'string' && FAQ_CATEGORIES.includes(category)
    && isText(question, 500) && isText(answer, 8000);
}

const sameFaq = (a: FaqContent, b: FaqContent) => a.category === b.category && a.question === b.question && a.answer === b.answer;

export const adminOperationsHandlers: HttpHandler[] = [
  // 신고: 최근 신고순. 응답에 hasNext가 없다(서버 ReportsResponseDto).
  http.get('*/api/admin/reports', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const url = new URL(request.url);
    const paging = readPage(url, 20);
    const status = url.searchParams.get('status');
    if (!paging || (status !== null && !REPORT_STATUSES.includes(status))) return invalidInput();
    const sourceType = url.searchParams.get('sourceType');
    const reportedUserId = url.searchParams.get('reportedUserId');
    const filtered = reports
      .filter((item) => !status || item.status === status)
      .filter((item) => !sourceType || item.sourceType === sourceType)
      .filter((item) => !reportedUserId || item.reportedId === reportedUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const { content, page, size, totalElements, totalPages } = pageOf(filtered, paging.page, paging.size);
    return ok({ content, page, size, totalElements, totalPages });
  }),

  http.get('*/api/admin/reports/:reportId', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const report = reports.find((item) => item.reportId === params.reportId);
    return report ? ok(report) : fail(404, 'REPORT_NOT_FOUND', '신고 내역을 찾을 수 없습니다.');
  }),

  // 처리 상태는 PENDING으로 되돌릴 수 없다. 이미 처리한 신고도 다시 처리할 수 있다. 빈 메모는 지운다.
  http.patch('*/api/admin/reports/:reportId', async ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    const status = body?.status;
    if (typeof status !== 'string' || !REPORT_STATUSES.includes(status) || !isOptionalText(body?.adminNote, 500)) {
      return invalidInput();
    }
    const index = reports.findIndex((item) => item.reportId === params.reportId);
    if (index < 0) return fail(404, 'REPORT_NOT_FOUND', '신고 내역을 찾을 수 없습니다.');
    if (status === 'PENDING') return invalidInput('유효한 처리 상태를 선택해주세요.');
    const note = typeof body?.adminNote === 'string' && body.adminNote.trim() ? body.adminNote.trim() : null;
    const updated: MswAdminReport = {
      ...reports[index]!,
      status: status as MswAdminReport['status'],
      adminNote: note,
      reviewedAt: nowKst(),
    };
    reports[index] = updated;
    return ok(updated);
  }),

  // 설문·매칭 일정 설정: 세 값 모두 필수, 분 단위, 설문 시작 ≤ 매칭 시작 < 매칭 종료.
  // 저장하면 일정 조회(GET /api/matching/config, roommateSurvey.ts)가 이 값을 준다.
  http.patch('*/api/admin/match/config', async ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    const surveyStartDate = body?.surveyStartDate;
    const matchStartDate = body?.matchStartDate;
    const matchEndDate = body?.matchEndDate;
    if (typeof surveyStartDate !== 'string' || typeof matchStartDate !== 'string' || typeof matchEndDate !== 'string'
      || ![surveyStartDate, matchStartDate, matchEndDate].every((value) => MATCH_DATE.test(value))) {
      return invalidInput();
    }
    if (matchStartDate >= matchEndDate) return invalidInput('매칭 종료 시각은 시작 시각보다 늦어야 합니다.');
    if (surveyStartDate > matchStartDate) return invalidInput('설문 시작 시각은 매칭 시작 시각보다 늦을 수 없습니다.');
    setMswMatchingPeriod({ surveyStartDate, matchStartDate, matchEndDate });
    return ok(null);
  }),

  // FAQ: 꺼진 FAQ도 함께 준다.
  http.get('*/api/admin/chatbot/faqs', ({ request }) => denyUnlessAdmin(request) ?? ok({ faqs })),

  // 같은 키·같은 내용은 건너뛰고(skipped), 같은 키에 다른 내용이면 409 UPDATE_CONFLICT(아무것도 넣지 않음).
  http.post('*/api/admin/chatbot/faqs', async ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const list: unknown = (await readJson(request))?.faqs;
    if (!Array.isArray(list) || list.length < 1 || list.length > 50 || !list.every(isFaqContent)) return invalidInput();
    const pending = new Map<string, FaqContent>();
    for (const item of list) {
      const existing = pending.get(item.sourceKey) ?? faqs.find((faq) => faq.sourceKey === item.sourceKey);
      if (existing && !sameFaq(existing, item)) {
        return fail(409, 'UPDATE_CONFLICT', `같은 FAQ 키에 다른 내용이 지정되어 있습니다: ${item.sourceKey}`);
      }
      if (!existing) pending.set(item.sourceKey, item);
    }
    let nextId = Math.max(0, ...faqs.map((faq) => faq.id)) + 1;
    for (const item of pending.values()) faqs.push({ id: nextId++, ...item, active: true });
    return ok({ added: pending.size, skipped: list.length - pending.size });
  }),

  // FAQ가 하나도 없을 때만 기본 FAQ를 넣는다.
  http.post('*/api/admin/chatbot/faqs/seed', ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    if (faqs.length > 0) return ok({ added: 0 });
    faqs = Array.from({ length: MSW_ADMIN_FAQ_SEED_COUNT }, (_, i) => ({
      id: i + 1,
      sourceKey: `seed.faq-${i + 1}`,
      category: 'RULE' as const,
      question: `기본 질문 ${i + 1}`,
      answer: `기본 답변 ${i + 1}`,
      active: true,
    }));
    return ok({ added: MSW_ADMIN_FAQ_SEED_COUNT });
  }),

  http.patch('*/api/admin/chatbot/faqs/:id/active', async ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const active = (await readJson(request))?.active;
    if (typeof active !== 'boolean') return invalidInput();
    const faq = faqs.find((item) => item.id === Number(params.id));
    if (!faq) return fail(404, 'NOT_FOUND_FAQ', 'FAQ를 찾을 수 없습니다.');
    faq.active = active;
    return noContent();
  }),

  // 모집글 숨김: 204. 이미 숨긴 글도 성공. 모집글 목록(mate-post.ts)에는 반영하지 않고, 숨긴 ID만 기록한다.
  http.patch('*/api/admin/recruitments/:recruitmentId/hide', ({ request, params }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const recruitmentId = String(params.recruitmentId);
    if (!UUID.test(recruitmentId)) return invalidInput();
    if (recruitmentId === MSW_ADMIN_MISSING_RECRUITMENT_ID) return fail(404, 'RECRUITMENT_NOT_FOUND', '모집글을 찾을 수 없습니다.');
    hiddenRecruitmentIds.add(recruitmentId);
    return noContent();
  }),

  // 공지 발송: 202로 접수만 한다. 같은 requestId를 다시 받으면 보내지 않고 같은 답을 준다.
  http.post('*/api/admin/notifications', async ({ request }) => {
    const denied = denyUnlessAdmin(request);
    if (denied) return denied;
    const body = await readJson(request);
    const requestId = body?.requestId;
    const audience = body?.audience;
    const title = body?.title;
    const text = body?.body;
    const recipients: unknown = body?.recipientIds ?? null;
    const recipientsValid =
      recipients === null
      || (Array.isArray(recipients) && recipients.length <= 1000 && recipients.every((id) => isText(id, 128)));
    if (typeof requestId !== 'string' || !UUID.test(requestId) || (audience !== 'ALL' && audience !== 'SELECTED')
      || !recipientsValid || !isText(title, 100) || !isText(text, 500)) {
      return invalidInput();
    }
    const recipientIds = Array.isArray(recipients) ? (recipients as string[]) : [];
    if ((audience === 'ALL') === (recipientIds.length > 0)) return invalidInput();
    if (!announcements.some((item) => item.requestId === requestId)) {
      announcements.push({ requestId, audience, recipientIds: [...recipientIds], title, body: text });
    }
    return ok({ requestId }, 202);
  }),
];
