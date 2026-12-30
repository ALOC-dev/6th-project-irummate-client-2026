// 생활관 일정 시각 변환. 서버는 시간대가 붙은 ISO 시각을 주고받고, 화면은 한국 시간 값(입력 칸 값)을 쓴다.
// 기숙사 일정은 모두 한국 기준이라 관리자 기기의 시간대와 상관없이 한국 시간(+09:00)으로 읽고 보낸다.
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const isScheduleDate = (value: string) => DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
export const isScheduleDateTime = (value: string) => DATE_TIME.test(value) && !Number.isNaN(Date.parse(`${value}:00Z`));

// ISO 시각 → 한국 시간 'YYYY-MM-DDTHH:mm'. 읽을 수 없으면 빈 문자열.
export function toKstDateTime(iso: string): string {
  const at = Date.parse(iso);
  return Number.isNaN(at) ? '' : new Date(at + KST_OFFSET_MS).toISOString().slice(0, 16);
}

// 'YYYY-MM-DD'에 날짜를 더한다.
export function addDays(date: string, amount: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + amount)).toISOString().slice(0, 10);
}

export const kstMidnight = (date: string) => `${date}T00:00:00+09:00`;
export const kstDateTime = (value: string) => `${value}:00+09:00`;

// 두 시각이 같은 순간인지. 둘 다 없으면 같다.
export function sameInstant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return Date.parse(a) === Date.parse(b);
}

// ── 달 ('YYYY-MM') ──

export function currentKstMonth(now: Date): string {
  return toKstDateTime(now.toISOString()).slice(0, 7);
}

// ?month= 값. 읽을 수 없으면 이번 달.
export function monthFrom(value: string | null, now: Date): string {
  return value && MONTH.test(value) ? value : currentKstMonth(now);
}

export function shiftMonth(month: string, amount: number): string {
  const [year, value] = month.split('-').map(Number);
  return new Date(Date.UTC(year!, value! - 1 + amount, 1)).toISOString().slice(0, 7);
}

// 사용자용 조회 범위 [from, to). 그 달 1일부터 다음 달 1일 전까지.
export function monthRange(month: string): { from: string; to: string } {
  return { from: `${month}-01`, to: `${shiftMonth(month, 1)}-01` };
}

export function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  return `${year}년 ${value}월`;
}

// ── 표시 ──

const shortDate = (date: string) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;

// '2026-10-01' → '10월 1일 (목)'
export function dayLabel(date: string): string {
  const weekday = WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일 (${weekday})`;
}

// 일정의 시작 날짜(한국 시간).
export function scheduleStartDate(schedule: { startAt: string }): string {
  return toKstDateTime(schedule.startAt).slice(0, 10);
}

// 목록 한 줄의 시간 글자.
// 종일: 하루면 '하루 종일', 여러 날이면 '10.20 ~ 10.24'(종료 0시는 그 전날까지).
// 시간: '10:00–14:00'(같은 날), '23:00 ~ 10.2 01:00'(다른 날), '14:00'(끝 없음).
export function scheduleTimeText(schedule: { allDay: boolean; startAt: string; endAt: string | null }): string {
  const start = toKstDateTime(schedule.startAt);
  const end = schedule.endAt ? toKstDateTime(schedule.endAt) : '';
  if (schedule.allDay) {
    const last = end ? addDays(end.slice(0, 10), end.slice(11) === '00:00' ? -1 : 0) : '';
    return last && last > start.slice(0, 10) ? `${shortDate(start)} ~ ${shortDate(last)}` : '하루 종일';
  }
  if (!end) return start.slice(11);
  if (end.slice(0, 10) === start.slice(0, 10)) return `${start.slice(11)}–${end.slice(11)}`;
  return `${start.slice(11)} ~ ${shortDate(end)} ${end.slice(11)}`;
}

// 목록을 시작 날짜(한국 시간)별로 묶는다. 입력 순서를 유지한다.
export function groupSchedulesByDate<T extends { startAt: string }>(schedules: readonly T[]): Array<[string, T[]]> {
  const groups = new Map<string, T[]>();
  for (const schedule of schedules) {
    const date = scheduleStartDate(schedule);
    groups.set(date, [...(groups.get(date) ?? []), schedule]);
  }
  return [...groups];
}
