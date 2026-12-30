import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { paths } from '@app/router/paths';
import { useGoBack } from '@shared/lib';
import { FilterChip, Icon, IconButton, PageHeader, Toast } from '@shared/ui';

import { AdminScheduleMonthPanel } from './AdminScheduleMonthPanel';
import { AdminScheduleReviewPanel } from './AdminScheduleReviewPanel';

type ScheduleTab = 'schedules' | 'reviews';

const TABS: ReadonlyArray<{ value: ScheduleTab; label: string }> = [
  { value: 'schedules', label: '일정' },
  { value: 'reviews', label: '추출 검토' },
];

// AD-08 생활관 일정. 탭은 ?tab=(기본 일정, reviews는 추출 검토), 달은 ?month=YYYY-MM(기본 이번 달, 한국 시간).
// 일정 탭: 한 달 일정을 날짜별로 보고 추가·수정·삭제한다. 추출 검토 탭: 공지에서 자동으로 뽑았지만 확인이 필요한 건.
export default function AdminDormitorySchedulesPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const goBack = useGoBack(paths.admin.home);
  const [toast, setToast] = useState<string | null>(null);
  const tab: ScheduleTab = searchParams.get('tab') === 'reviews' ? 'reviews' : 'schedules';

  // 탭을 바꾸면 보던 달은 남기고 열린 시트·확인 창은 닫는다.
  const changeTab = (next: ScheduleTab) => {
    const params = new URLSearchParams();
    const month = searchParams.get('month');
    if (month) params.set('month', month);
    if (next === 'reviews') params.set('tab', next);
    const search = params.toString();
    void navigate({ pathname: location.pathname, search: search ? `?${search}` : '' });
  };

  return (
    <main className="min-h-dvh pb-[calc(2rem+var(--safe-area-bottom))]">
      <PageHeader
        title="생활관 일정"
        subtitle="사용자 달력에 보이는 일정"
        leading={
          <span className="lg:hidden">
            <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
              <Icon name="caret-left" className="size-5.5 text-fg-strong" />
            </IconButton>
          </span>
        }
      />
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-3">
        <div role="group" aria-label="보기" className="flex gap-2">
          {TABS.map((item) => (
            <FilterChip key={item.value} selected={item.value === tab} onClick={() => changeTab(item.value)}>
              {item.label}
            </FilterChip>
          ))}
        </div>
        {tab === 'reviews' ? (
          <AdminScheduleReviewPanel onNotice={setToast} />
        ) : (
          <AdminScheduleMonthPanel onNotice={setToast} />
        )}
      </div>
      <Toast open={toast !== null} onDismiss={() => setToast(null)}>
        {toast}
      </Toast>
    </main>
  );
}
