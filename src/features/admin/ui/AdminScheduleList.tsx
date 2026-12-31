import { GlassCard, ListItem } from '@shared/ui';

import type { AdminDormitorySchedule } from '../api/adminDormitoryScheduleApi';
import { ADMIN_SCHEDULE_CATEGORY_LABELS } from '../model/adminScheduleForm';
import { dayLabel, groupSchedulesByDate, scheduleTimeText } from '../model/adminScheduleTime';

export interface AdminScheduleListProps {
  schedules: readonly AdminDormitorySchedule[];
  onSelect(schedule: AdminDormitorySchedule): void;
}

// AD-08 한 달 일정 목록. 시작 날짜(한국 시간)별로 묶는다. 앞 달에 시작한 여러 날 일정은 그 시작 날짜 아래에 둔다.
// 줄: 제목 / 종류 · 시간 · 대상 · (자동 등록)
export function AdminScheduleList({ schedules, onSelect }: AdminScheduleListProps) {
  return (
    <div className="flex flex-col gap-4">
      {groupSchedulesByDate(schedules).map(([date, items]) => (
        <section key={date} aria-label={dayLabel(date)}>
          <h2 className="mb-2 px-1 text-caption font-semibold text-fg-muted">{dayLabel(date)}</h2>
          <GlassCard padding="none" className="divide-y divide-border-subtle px-4 py-1">
            {items.map((schedule) => (
              <ListItem
                key={schedule.id}
                title={schedule.title}
                subtitle={[
                  ADMIN_SCHEDULE_CATEGORY_LABELS[schedule.category],
                  scheduleTimeText(schedule),
                  schedule.audience,
                  schedule.sourceType === 'AI' ? '자동 등록' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onClick={() => onSelect(schedule)}
              />
            ))}
          </GlassCard>
        </section>
      ))}
    </div>
  );
}
