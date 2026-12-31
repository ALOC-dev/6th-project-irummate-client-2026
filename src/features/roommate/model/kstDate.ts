// 한국 날짜('YYYY-MM-DD') 계산. 추천일·마감일은 모두 한국 날짜로 비교해 자정 근처에서 하루가 어긋나지 않게 한다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// 서버 LocalDateTime: 시간대 표시가 없는 한국 시각(예: 2026-12-02T09:30:00)
const LOCAL_DATE_TIME = /^(\d{4}-\d{2}-\d{2})T[\d:.]+$/;

// 지금 시각의 한국 날짜
export function kstToday(now: Date): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

// 지금 시각의 한국 시각 'YYYY-MM-DDTHH:mm'(분까지)
export function kstNowMinute(now: Date): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 16);
}

// 서버 날짜·시각 글자의 한국 날짜. 읽을 수 없으면 null.
export function kstDateOf(value: string | null): string | null {
  if (!value) return null;
  if (DATE_ONLY.test(value)) return value;
  const local = LOCAL_DATE_TIME.exec(value);
  if (local) return local[1] ?? null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : kstToday(new Date(time));
}

// 한국 날짜 'YYYY-MM-DD'(또는 'YYYY-MM-DDTHH:mm'의 날짜) → '12월 8일'. 형식이 다르면 null.
export function monthDayLabel(value: string | null): string | null {
  const date = value && LOCAL_DATE_TIME.test(value) ? value.slice(0, 10) : value;
  if (!date || !DATE_ONLY.test(date)) return null;
  const [, month, day] = date.split('-');
  return `${Number(month)}월 ${Number(day)}일`;
}

// 두 한국 날짜 사이의 날 수(to - from)
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (24 * 60 * 60 * 1000));
}
