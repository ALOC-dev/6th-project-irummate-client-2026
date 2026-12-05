import type { components } from '@shared/api/generated/schema';
import type { YearMonth } from '@shared/lib';

import type { DormEvent, DormEventCategory } from './types';

type CalendarEvent = components['schemas']['CalendarEvent'];

// 서버 CalendarController(GET /api/dormitory-schedules)의 일정 한 건.
// OpenAPI 문서에는 null 표시가 없지만, 서버는 값이 없으면 null을 준다(예: 시작 시각만 있는 일정의 endAt).
export type ServerSchedule = { [K in keyof CalendarEvent]?: CalendarEvent[K] | null };

// 서버 분류 7개 → 지금 달력의 색 4개. 임시: 분류를 다시 정하면 바꾼다. 모르는 값은 생활.
const CATEGORY: Record<string, DormEventCategory> = {
  APPLICATION: '신청',
  PAYMENT: '신청',
  MATCHING: '신청',
  RESULT: '행사',
  MOVE_IN: '생활',
  MOVE_OUT: '생활',
  OTHER: '생활',
};

const pad = (value: number) => String(value).padStart(2, '0');

/** 보고 있는 달의 조회 범위(한국 시간 날짜). from은 넣고 to는 빼므로 to는 다음 달 1일이다. */
export function monthRange({ year, month }: YearMonth): { from: string; to: string } {
  const next = new Date(year, month + 1, 1);
  return {
    from: `${year}-${pad(month + 1)}-01`,
    to: `${next.getFullYear()}-${pad(next.getMonth() + 1)}-01`,
  };
}

function previousDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day! - 1));
  return value.toISOString().slice(0, 10);
}

function shortDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}/${day}`;
}

/** 마지막으로 보이는 날. 끝이 0시 정각이면(종일 일정은 늘 그렇다) 그 전날까지다. 끝이 없으면 시작한 날이다. */
function lastDayOf(startDate: string, endAt: string | null | undefined): string {
  if (!endAt) return startDate;
  const endDate = endAt.slice(0, 10);
  const last = endAt.slice(11, 16) === '00:00' ? previousDay(endDate) : endDate;
  return last > startDate ? last : startDate;
}

/**
 * 서버 일정 → 달력 일정. 여러 날 일정은 시작한 날부터 마지막 날까지 매일 보인다.
 * 세부 줄: 시간(하루 종일이 아니면) · 끝나는 날(여러 날이면 "~M/D") · 대상 · 설명
 * 번호나 시작 시각이 없으면 그릴 수 없어 null이다.
 */
export function toDormEvent(item: ServerSchedule): DormEvent | null {
  if (item.id == null || !item.startAt) return null;
  const date = item.startAt.slice(0, 10);
  const lastDay = lastDayOf(date, item.endAt);
  const parts: string[] = [];
  if (!item.allDay) {
    const start = item.startAt.slice(11, 16);
    const sameDayEnd = item.endAt && lastDay === date && item.endAt.slice(0, 10) === date ? item.endAt.slice(11, 16) : null;
    parts.push(sameDayEnd ? `${start}–${sameDayEnd}` : start);
  }
  if (lastDay > date) parts.push(`~${shortDate(lastDay)}`);
  if (item.audience) parts.push(item.audience);
  if (item.description) parts.push(item.description);

  return {
    id: String(item.id),
    date,
    ...(lastDay > date ? { endDate: lastDay } : {}),
    title: item.title ?? '',
    category: CATEGORY[item.category ?? ''] ?? '생활',
    ...(parts.length ? { detail: parts.join(' · ') } : {}),
  };
}
