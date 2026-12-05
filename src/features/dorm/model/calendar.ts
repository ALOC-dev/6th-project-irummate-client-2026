import type { DormEvent } from './types';

export { dateKey, monthCells, shiftMonth, toDateKey, type YearMonth } from '@shared/lib';

// 한 일정이 칸을 채우는 최대 날수. 서버 조회 기간 상한(366일)과 같다.
const MAX_SPAN_DAYS = 366;

function nextDay(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + 1)).toISOString().slice(0, 10);
}

/** 날짜별 일정. 여러 날 일정은 시작한 날부터 마지막 날까지 매일 넣는다. */
export function groupByDate(events: DormEvent[]): Map<string, DormEvent[]> {
  const grouped = new Map<string, DormEvent[]>();
  for (const event of events) {
    let key = event.date;
    for (let day = 0; day < MAX_SPAN_DAYS; day += 1) {
      grouped.set(key, [...(grouped.get(key) ?? []), event]);
      if (!event.endDate || key >= event.endDate) break;
      key = nextDay(key);
    }
  }
  return grouped;
}

export function nextEventAfter(events: DormEvent[], key: string): DormEvent | undefined {
  return [...events].sort((a, b) => a.date.localeCompare(b.date)).find((event) => event.date > key);
}

/** 고른 날짜 머리글. 오늘이면 today를 따로 돌려주어 화면이 색으로 구분한다. */
export function selectedLabel(key: string, todayKey: string): { date: string; today: boolean } {
  const [, month, date] = key.split('-').map(Number);
  return { date: `${month}월 ${date}일`, today: key === todayKey };
}

/** 일정이 없을 때 문구와, 오늘이면 다음 일정 안내. */
export function emptyLabel(events: DormEvent[], selectedKey: string, todayKey: string): { text: string; next?: string } {
  const next = selectedKey === todayKey ? nextEventAfter(events, todayKey) : undefined;
  if (!next) return { text: '일정이 없어요' };
  const [, month, date] = next.date.split('-').map(Number);
  return { text: '일정이 없어요', next: `다음 일정 ${month}/${date} ${next.title}` };
}
