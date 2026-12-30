// 일정 추출 검토 건(AD-08 추출 검토 탭)의 표시. 서버 문서에는 추출 결과(schedules) 모양이 정해져 있지 않다.
// 서버 구현(CalendarExtractionOutput.Candidate) 기준으로 일정 모양이면 줄로 보여 주고, 모양이 다르면 원문 글자로 보여 준다.
import { isAppError } from '@shared/api';

import { ADMIN_DORMITORY_SCHEDULE_CATEGORIES, type AdminDormitoryScheduleCategory } from '../api/adminDormitoryScheduleApi';
import { ADMIN_SCHEDULE_CATEGORY_LABELS } from './adminScheduleForm';

// 서버가 검토로 넘긴 이유. 모르는 값은 코드를 그대로 보여 준다.
const REASON_LABELS: Record<string, string> = {
  NOTICE_CHANGED: '공지 내용이 바뀌었어요',
  AMBIGUOUS_EVENT: '일정 정보가 분명하지 않아요',
  POSSIBLE_DUPLICATE: '이미 등록한 일정과 겹칠 수 있어요',
};

export function scheduleReviewReasonLabel(reason: string): string {
  return REASON_LABELS[reason] ?? (reason || '확인이 필요해요');
}

export interface ScheduleReviewRow {
  title: string;
  category: string | null;
  // '2027-02-27 09:00 ~ 2027-02-28'처럼 서버가 준 날짜·시각을 그대로 잇는다(해석하지 않는다).
  when: string;
  audience: string | null;
  // 공지에서 근거로 뽑은 문장
  evidence: string | null;
  // 사람이 확인할 점(서버 문구)
  note: string | null;
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

function categoryLabel(value: unknown): string | null {
  return (ADMIN_DORMITORY_SCHEDULE_CATEGORIES as readonly unknown[]).includes(value)
    ? ADMIN_SCHEDULE_CATEGORY_LABELS[value as AdminDormitoryScheduleCategory]
    : text(value);
}

function toRow(item: unknown): ScheduleReviewRow | null {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return null;
  const value = item as Record<string, unknown>;
  const title = text(value.title);
  if (!title) return null;
  const start = [text(value.startDate), text(value.startTime)].filter(Boolean).join(' ');
  const end = [text(value.endDate), text(value.endTime)].filter(Boolean).join(' ');
  return {
    title,
    category: categoryLabel(value.category),
    when: start && end ? `${start} ~ ${end}` : start || (end ? `~ ${end}` : '날짜 없음'),
    audience: text(value.audience),
    evidence: text(value.evidence),
    note: text(value.reviewReason),
  };
}

// 모든 항목이 일정 모양이면 줄 목록, 아니면 null(원문으로 보여 준다).
export function scheduleReviewRows(schedules: unknown): ScheduleReviewRow[] | null {
  if (!Array.isArray(schedules)) return null;
  const rows = schedules.map(toRow);
  return rows.every((row): row is ScheduleReviewRow => row !== null) ? rows : null;
}

// 원문 표시. 글자로만 보여 준다.
export function scheduleReviewRawText(schedules: unknown): string {
  if (schedules === undefined || schedules === null) return '추출 결과가 없어요';
  return typeof schedules === 'string' ? schedules : (JSON.stringify(schedules, null, 2) ?? String(schedules));
}

export function resolveReviewFailureMessage(error: unknown): string {
  if (isAppError(error) && error.status === 404) return '찾을 수 없는 검토 건이에요. 목록을 새로 불러와 주세요';
  return '검토 완료로 바꾸지 못했어요. 잠시 후 다시 시도해 주세요';
}
