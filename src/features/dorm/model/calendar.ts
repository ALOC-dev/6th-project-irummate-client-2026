import type { DormEvent } from './types';

export { dateKey, monthCells, shiftMonth, toDateKey, type YearMonth } from '@shared/lib';

export function groupByDate(events: DormEvent[]): Map<string, DormEvent[]> {
  const grouped = new Map<string, DormEvent[]>();
  for (const event of events) grouped.set(event.date, [...(grouped.get(event.date) ?? []), event]);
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
