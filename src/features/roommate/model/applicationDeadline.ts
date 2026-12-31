// 룸메이트 신청 마감 D-day. 마감이 지났는지는 한국 시각(분)으로, 남은 날 수는 한국 날짜끼리 센다
// (날 수를 시각 차이로 세면 자정 근처에서 하루가 어긋난다).
// 마감은 매칭 기간 API의 matchEndDate(한국 시각 'YYYY-MM-DDTHH:mm', 그 시각은 제외)다.
// 없거나(기간 미설정) 지났으면 null(배지를 숨김).
import { daysBetween, kstDateOf, kstNowMinute, kstToday } from './kstDate';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// 신청할 수 있는 마지막 한국 날짜. 종료 시각이 00:00이면 그 전날까지다.
function lastDayOf(end: string): string | null {
  if (DATE_ONLY.test(end)) return end;
  if (!DATE_TIME.test(end)) return null;
  const date = kstDateOf(end);
  if (!date || end.slice(11, 16) !== '00:00') return date;
  return new Date(Date.parse(`${date}T00:00:00Z`) - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function ddayLabel(endDate: string | null, now: Date): string | null {
  if (!endDate) return null;
  if (DATE_TIME.test(endDate) && kstNowMinute(now) >= endDate) return null;
  const lastDay = lastDayOf(endDate);
  if (!lastDay) return null;
  const left = daysBetween(kstToday(now), lastDay);
  if (left < 0) return null;
  return left === 0 ? 'D-DAY' : `D-${left}`;
}
