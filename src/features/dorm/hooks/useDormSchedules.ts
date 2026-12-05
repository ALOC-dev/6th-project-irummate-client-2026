import { useQueries } from '@tanstack/react-query';

import type { YearMonth } from '@shared/lib';

import { findDormitorySchedules } from '../api/scheduleApi';
import { monthRange, toDormEvent, type ServerSchedule } from '../model/serverSchedule';
import type { DormEvent } from '../model/types';
import { dormKeys } from './useDormNotices';

function scheduleQuery(yearMonth: YearMonth) {
  const { from, to } = monthRange(yearMonth);
  return { queryKey: dormKeys.schedules(from), queryFn: () => findDormitorySchedules(from, to) };
}

type ScheduleResult = { data?: ServerSchedule[] | undefined; isPending: boolean; isError: boolean };

// 여러 달에 걸친 일정은 두 달 응답에 모두 들어 있어 번호로 한 번만 둔다. 상태는 보고 있는 달(첫 번째) 기준이다.
function combineSchedules(results: ScheduleResult[]) {
  const byId = new Map<number, DormEvent>();
  for (const result of results) {
    for (const item of result.data ?? []) {
      if (item.id == null || byId.has(item.id)) continue;
      const event = toDormEvent(item);
      if (event) byId.set(item.id, event);
    }
  }
  const current = results[0];
  return { events: [...byId.values()], isPending: current?.isPending ?? true, isError: current?.isError ?? false };
}

/**
 * 달력의 생활관 일정. 보고 있는 달과 고른 날짜의 달을 불러온다(달을 넘겨도 고른 날짜는 그대로라 그날 일정도 필요).
 * 한 번 받은 달은 캐시에서 바로 보인다.
 */
export function useDormSchedules(visible: YearMonth, selected: YearMonth) {
  const same = visible.year === selected.year && visible.month === selected.month;
  const months = same ? [visible] : [visible, selected];
  return useQueries({
    queries: months.map(scheduleQuery),
    combine: combineSchedules,
  });
}
