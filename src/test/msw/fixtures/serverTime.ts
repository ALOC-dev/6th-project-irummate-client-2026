// 서버 시각 모양: 한국 시각, 시간대 표시 없음(Java LocalDateTime, 예: 2026-11-29T10:00:00).
// 가짜 서버 응답은 이 모양으로 시각을 만든다(block·chat·mate-post·notification 핸들러에서 씀).
const pad = (value: number) => String(value).padStart(2, '0');

export function toServerDateTime(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** 지금에서 ms만큼 지난(음수면 앞선) 서버 시각 */
export function serverTimeFromNow(ms: number, now: Date = new Date()): string {
  return toServerDateTime(new Date(now.getTime() + ms));
}

/** days일 전 그날 hours시 */
export function serverDaysAgo(days: number, hours: number, now: Date = new Date()): string {
  return toServerDateTime(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, hours));
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
