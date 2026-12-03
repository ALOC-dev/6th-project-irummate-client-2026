// 룸메이트 신청 마감 D-day. 한국 날짜끼리만 비교한다(시각을 쓰면 자정 근처에서 하루가 어긋난다).
// 마감일은 매칭 기간 API의 matchEndDate다. 없거나(기간 미설정) 지났으면 null(배지를 숨김).
import { daysBetween, kstToday } from './kstDate';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function ddayLabel(endDate: string | null, now: Date): string | null {
  if (!endDate || !DATE_ONLY.test(endDate)) return null;
  const left = daysBetween(kstToday(now), endDate);
  if (left < 0) return null;
  return left === 0 ? 'D-DAY' : `D-${left}`;
}
