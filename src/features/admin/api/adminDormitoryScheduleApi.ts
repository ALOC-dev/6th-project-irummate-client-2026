// 관리자 생활관 일정 API. 경로는 서버 AdminCalendarController(/api/admin/dormitory-schedules), 함수 이름은 그 메서드에 맞춘다.
// 서버 이름 create·update·delete는 너무 넓어 대상을 붙인다(createDormitorySchedule 등).
// 목록은 관리자 전용 API가 없어 dorm 기능이 공개한 findDormitorySchedules(사용자용 조회)를 화면에서 쓴다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { pickKnown, readFlag, readOptionalText, readText } from './adminApiValues';

type CalendarEventRequest = components['schemas']['Request'];
type CalendarEventPatch = components['schemas']['CalendarEventPatch'];
type CalendarEventResponse = components['schemas']['CalendarEvent'];
type ReviewItemsResponse = components['schemas']['ReviewItems'];
type ReviewItemResponse = components['schemas']['ReviewItem'];

export const ADMIN_DORMITORY_SCHEDULE_CATEGORIES = [
  'APPLICATION',
  'RESULT',
  'PAYMENT',
  'MOVE_IN',
  'MOVE_OUT',
  'MATCHING',
  'OTHER',
] as const;
// 서버 CalendarEvent.Category
export type AdminDormitoryScheduleCategory = (typeof ADMIN_DORMITORY_SCHEDULE_CATEGORIES)[number];

// MANUAL: 관리자가 직접 등록, AI: 공지에서 자동 등록(원문 공지를 바꿀 수 없음)
export type AdminDormitoryScheduleSource = 'MANUAL' | 'AI';

// 서버 CalendarEventDto.Request 제한
export const ADMIN_SCHEDULE_TITLE_MAX_LENGTH = 200;
export const ADMIN_SCHEDULE_AUDIENCE_MAX_LENGTH = 200;
export const ADMIN_SCHEDULE_DESCRIPTION_MAX_LENGTH = 5000;

export interface AdminDormitorySchedule {
  id: number;
  title: string;
  category: AdminDormitoryScheduleCategory;
  audience: string | null;
  description: string | null;
  allDay: boolean;
  // ISO 8601 시각(시간대 포함)
  startAt: string;
  endAt: string | null;
  sourceType: AdminDormitoryScheduleSource;
  noticeId: number | null;
  noticeUrl: string | null;
}

// 새 일정. 종일 일정은 시작·종료가 한국 시간 자정이어야 하고, 종료를 비우면 서버가 다음 날 자정으로 채운다.
// 종료는 시작보다 뒤여야 한다. 어기면 400 INVALID_INPUT.
export interface AdminDormitoryScheduleInput {
  title: string;
  category: AdminDormitoryScheduleCategory;
  audience?: string;
  description?: string;
  allDay: boolean;
  startAt: string;
  endAt?: string;
  noticeId?: number;
}

// 수정은 바꿀 필드만 보낸다. 선택 항목(audience·description·endAt·noticeId)에 null을 보내면 값이 지워진다.
// 빈 객체는 서버가 거절하므로(minProperties 1) 보내기 전에 막는다.
export type AdminDormitorySchedulePatch = CalendarEventPatch;

// 공지에서 자동 추출했지만 사람이 확인해야 하는 건. schedules는 서버가 검토용으로 넘기는 추출 결과(JSON) 그대로다.
export interface AdminScheduleReview {
  id: number;
  noticeId: number;
  bodyVersion: number;
  noticeTitle: string;
  noticeUrl: string | null;
  schedules: unknown;
  // 확인이 필요한 이유(예: NOTICE_CHANGED)
  reason: string;
}

// 서버가 한 번에 주는 검토 건 수. 이보다 적게 오면 마지막 쪽이다.
export const ADMIN_SCHEDULE_REVIEWS_PAGE_SIZE = 50;

function readId(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

// 서버 일정 한 건. 사용자용 조회(dorm의 findDormitorySchedules)는 빈 값을 null로 준다.
type CalendarEventLike = { [K in keyof CalendarEventResponse]?: CalendarEventResponse[K] | null };

// 한 달 일정을 읽는 함수. 관리자 화면은 dorm 기능이 공개한 사용자용 조회를 넘겨받는다(feature끼리 직접 import하지 않는다).
export type DormitoryScheduleSource = (from: string, to: string) => Promise<readonly CalendarEventLike[]>;

function toSchedule(data: CalendarEventLike | null | undefined): AdminDormitorySchedule {
  const id = readId(data?.id);
  const category = pickKnown<AdminDormitoryScheduleCategory | 'UNKNOWN'>(
    data?.category,
    ADMIN_DORMITORY_SCHEDULE_CATEGORIES,
    'UNKNOWN',
  );
  const startAt = readOptionalText(data?.startAt);
  if (!id || category === 'UNKNOWN' || !startAt) throw new Error('일정 응답을 읽을 수 없습니다.');
  return {
    id,
    title: readText(data?.title),
    category,
    audience: readOptionalText(data?.audience),
    description: readOptionalText(data?.description),
    allDay: readFlag(data?.allDay),
    startAt,
    endAt: readOptionalText(data?.endAt),
    sourceType: data?.sourceType === 'AI' ? 'AI' : 'MANUAL',
    noticeId: readId(data?.noticeId),
    noticeUrl: readOptionalText(data?.noticeUrl),
  };
}

// 사용자용 조회 결과를 관리자 화면 모양으로 바꾼다. 번호·분류·시작 시각이 없어 읽을 수 없는 건은 뺀다.
export function readDormitorySchedules(items: readonly CalendarEventLike[]): AdminDormitorySchedule[] {
  return items.flatMap((item) => {
    try {
      return [toSchedule(item)];
    } catch {
      return [];
    }
  });
}

function toReview(data: ReviewItemResponse): AdminScheduleReview | null {
  const id = readId(data.id);
  const noticeId = readId(data.noticeId);
  if (!id || !noticeId) return null;
  return {
    id,
    noticeId,
    bodyVersion: typeof data.bodyVersion === 'number' ? data.bodyVersion : 0,
    noticeTitle: readText(data.noticeTitle),
    noticeUrl: readOptionalText(data.noticeUrl),
    schedules: data.schedules ?? [],
    reason: readText(data.reason),
  };
}

// POST /api/admin/dormitory-schedules (operationId: create). 201과 만든 일정을 준다.
export async function createDormitorySchedule(input: AdminDormitoryScheduleInput): Promise<AdminDormitorySchedule> {
  const body: CalendarEventRequest = { ...input };
  const response = await apiClient.post<ApiEnvelope<CalendarEventResponse | null>>('/api/admin/dormitory-schedules', body);
  return toSchedule(unwrap(response.data));
}

// PATCH /api/admin/dormitory-schedules/{eventId} (operationId: update). 없는 일정은 404 CALENDAR_EVENT_NOT_FOUND.
export async function updateDormitorySchedule(
  eventId: number,
  patch: AdminDormitorySchedulePatch,
): Promise<AdminDormitorySchedule> {
  if (Object.keys(patch).length === 0) throw new Error('바꿀 일정 항목이 없습니다.');
  const response = await apiClient.patch<ApiEnvelope<CalendarEventResponse | null>>(
    `/api/admin/dormitory-schedules/${eventId}`,
    patch,
  );
  return toSchedule(unwrap(response.data));
}

// DELETE /api/admin/dormitory-schedules/{eventId} (operationId: delete). 204, 응답 본문 없음.
export async function deleteDormitorySchedule(eventId: number): Promise<void> {
  await apiClient.delete(`/api/admin/dormitory-schedules/${eventId}`);
}

// GET /api/admin/dormitory-schedules/extractions?afterId= (operationId: findReviews).
// 서버는 id 순으로 최대 50건을 준다. 다음 쪽은 마지막 id를 afterId로 넘긴다(처음은 0).
export async function findScheduleReviews(afterId = 0): Promise<AdminScheduleReview[]> {
  const response = await apiClient.get<ApiEnvelope<ReviewItemsResponse | null>>(
    '/api/admin/dormitory-schedules/extractions',
    { params: { afterId } },
  );
  return (unwrap(response.data)?.items ?? []).map(toReview).filter((item): item is AdminScheduleReview => item !== null);
}

// PATCH /api/admin/dormitory-schedules/extractions/{jobId} (operationId: resolveReview). 검토 완료 처리, 204.
// 없는 건은 404 CALENDAR_EXTRACTION_NOT_FOUND. 이미 검토한 건을 다시 보내도 성공한다.
export async function resolveScheduleReview(jobId: number): Promise<void> {
  await apiClient.patch(`/api/admin/dormitory-schedules/extractions/${jobId}`);
}
