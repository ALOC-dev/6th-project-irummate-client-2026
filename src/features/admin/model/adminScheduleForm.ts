// 관리자 생활관 일정 화면(AD-08)의 입력 값·검사·보낼 값·실패 안내.
// 종일 일정은 "마지막 날"을 받고(그날 포함), 서버에는 다음 날 한국 시간 0시로 보낸다(사용자 달력은 종료 0시를 그 전날까지로 그린다).
import { isAppError } from '@shared/api';

import {
  ADMIN_SCHEDULE_AUDIENCE_MAX_LENGTH,
  ADMIN_SCHEDULE_DESCRIPTION_MAX_LENGTH,
  ADMIN_SCHEDULE_TITLE_MAX_LENGTH,
  type AdminDormitorySchedule,
  type AdminDormitoryScheduleCategory,
  type AdminDormitoryScheduleInput,
  type AdminDormitorySchedulePatch,
} from '../api/adminDormitoryScheduleApi';
import {
  addDays,
  isScheduleDate,
  isScheduleDateTime,
  kstDateTime,
  kstMidnight,
  sameInstant,
  toKstDateTime,
} from './adminScheduleTime';

export const ADMIN_SCHEDULE_CATEGORY_LABELS: Record<AdminDormitoryScheduleCategory, string> = {
  APPLICATION: '신청',
  RESULT: '결과 발표',
  PAYMENT: '납부',
  MOVE_IN: '입사',
  MOVE_OUT: '퇴사',
  MATCHING: '매칭',
  OTHER: '기타',
};

// 입력 칸 값. 종일이면 start·end는 'YYYY-MM-DD', 아니면 'YYYY-MM-DDTHH:mm'(한국 시간). end는 비울 수 있다.
export interface ScheduleDraft {
  title: string;
  category: AdminDormitoryScheduleCategory | null;
  audience: string;
  description: string;
  allDay: boolean;
  start: string;
  end: string;
}

export type ScheduleDraftField = 'title' | 'category' | 'start' | 'end' | 'audience' | 'description';
export type ScheduleDraftErrors = Partial<Record<ScheduleDraftField, string>>;

export const EMPTY_SCHEDULE_DRAFT: ScheduleDraft = {
  title: '',
  category: null,
  audience: '',
  description: '',
  allDay: true,
  start: '',
  end: '',
};

// 등록된 일정 → 입력 칸 값. 종일 일정의 마지막 날이 시작일과 같으면 비워 둔다(하루짜리).
export function draftFromSchedule(schedule: AdminDormitorySchedule): ScheduleDraft {
  const start = toKstDateTime(schedule.startAt);
  const end = schedule.endAt ? toKstDateTime(schedule.endAt) : '';
  const base = {
    title: schedule.title,
    category: schedule.category,
    audience: schedule.audience ?? '',
    description: schedule.description ?? '',
    allDay: schedule.allDay,
  };
  if (!schedule.allDay) return { ...base, start, end };
  const startDate = start.slice(0, 10);
  const last = end ? addDays(end.slice(0, 10), end.slice(11) === '00:00' ? -1 : 0) : '';
  return { ...base, start: startDate, end: last > startDate ? last : '' };
}

// 종일 ↔ 시간 지정. 날짜는 남기고, 종료는 시간 지정으로 바꿀 때 비운다.
export function withAllDay(draft: ScheduleDraft, allDay: boolean): ScheduleDraft {
  if (draft.allDay === allDay) return draft;
  if (allDay) {
    const start = draft.start.slice(0, 10);
    const end = draft.end.slice(0, 10);
    return { ...draft, allDay, start, end: end > start ? end : '' };
  }
  return { ...draft, allDay, start: draft.start ? `${draft.start}T00:00` : '', end: '' };
}

// 입력 검사. 문제가 없으면 빈 객체.
export function scheduleDraftErrors(draft: ScheduleDraft): ScheduleDraftErrors {
  const errors: ScheduleDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = '제목을 입력해 주세요';
  else if (title.length > ADMIN_SCHEDULE_TITLE_MAX_LENGTH) errors.title = `제목은 ${ADMIN_SCHEDULE_TITLE_MAX_LENGTH}자까지 쓸 수 있어요`;
  if (!draft.category) errors.category = '종류를 골라 주세요';
  if (draft.audience.trim().length > ADMIN_SCHEDULE_AUDIENCE_MAX_LENGTH) {
    errors.audience = `대상은 ${ADMIN_SCHEDULE_AUDIENCE_MAX_LENGTH}자까지 쓸 수 있어요`;
  }
  if (draft.description.trim().length > ADMIN_SCHEDULE_DESCRIPTION_MAX_LENGTH) {
    errors.description = `설명은 ${ADMIN_SCHEDULE_DESCRIPTION_MAX_LENGTH}자까지 쓸 수 있어요`;
  }
  const valid = draft.allDay ? isScheduleDate : isScheduleDateTime;
  if (!draft.start) errors.start = draft.allDay ? '시작일을 정해 주세요' : '시작 시각을 정해 주세요';
  else if (!valid(draft.start)) errors.start = '날짜 형식을 확인해 주세요';
  if (draft.end && !valid(draft.end)) errors.end = '날짜 형식을 확인해 주세요';
  if (!errors.start && !errors.end && draft.end) {
    if (draft.allDay && draft.end < draft.start) errors.end = '마지막 날은 시작일과 같거나 뒤여야 해요';
    if (!draft.allDay && draft.end <= draft.start) errors.end = '종료 시각은 시작 시각보다 뒤여야 해요';
  }
  return errors;
}

// 검사를 통과한 입력 → 서버에 보낼 일정. 빈 선택 항목은 뺀다.
export function scheduleInputFromDraft(draft: ScheduleDraft): AdminDormitoryScheduleInput {
  const input: AdminDormitoryScheduleInput = {
    title: draft.title.trim(),
    category: draft.category ?? 'OTHER',
    allDay: draft.allDay,
    startAt: draft.allDay ? kstMidnight(draft.start) : kstDateTime(draft.start),
  };
  if (draft.allDay) input.endAt = kstMidnight(addDays(draft.end || draft.start, 1));
  else if (draft.end) input.endAt = kstDateTime(draft.end);
  const audience = draft.audience.trim();
  const description = draft.description.trim();
  if (audience) input.audience = audience;
  if (description) input.description = description;
  return input;
}

// 수정은 바뀐 항목만 보낸다. 비운 선택 항목은 null로 지운다. 바뀐 게 없으면 빈 객체.
export function schedulePatchFrom(
  original: AdminDormitorySchedule,
  input: AdminDormitoryScheduleInput,
): AdminDormitorySchedulePatch {
  const patch: AdminDormitorySchedulePatch = {};
  if (input.title !== original.title) patch.title = input.title;
  if (input.category !== original.category) patch.category = input.category;
  if ((input.audience ?? null) !== original.audience) patch.audience = input.audience ?? null;
  if ((input.description ?? null) !== original.description) patch.description = input.description ?? null;
  if (input.allDay !== original.allDay) patch.allDay = input.allDay;
  if (!sameInstant(input.startAt, original.startAt)) patch.startAt = input.startAt;
  if (!sameInstant(input.endAt, original.endAt)) patch.endAt = input.endAt ?? null;
  return patch;
}

// 저장 실패 안내. 서버 규칙: 형식·순서가 틀리면 400, 지워진 일정은 404.
export function scheduleSaveFailureMessage(error: unknown): string {
  if (isAppError(error) && error.status === 400) return '입력한 내용을 다시 확인해 주세요';
  if (isAppError(error) && error.status === 404) return '이미 지워진 일정이에요. 목록을 새로 불러와 주세요';
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요';
}

export function scheduleDeleteFailureMessage(error: unknown): string {
  if (isAppError(error) && error.status === 404) return '이미 지워진 일정이에요';
  return '지우지 못했어요. 잠시 후 다시 시도해 주세요';
}
