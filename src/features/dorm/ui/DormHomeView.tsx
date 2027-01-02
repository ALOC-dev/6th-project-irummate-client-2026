import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@app/router/paths';
import { toDateKey } from '@shared/lib';
import { IconButton, PageHeader, Toast } from '@shared/ui';

import { dormKeys, useDormNotices } from '../hooks/useDormNotices';
import { useDormSchedules } from '../hooks/useDormSchedules';
import { useOpenNotice } from '../hooks/useOpenNotice';
import { DormIcon } from './DormIcon';
import { LatestNoticeCard } from './LatestNoticeCard';
import { NoticeSection } from './NoticeSection';
import { PullToRefresh } from './PullToRefresh';
import { ScheduleSection } from './ScheduleSection';

const NOTICE_EMPTY_TEXT = {
  loading: '공지를 불러오는 중이에요',
  error: '공지를 불러오지 못했어요',
  empty: '새 공지가 없어요',
} as const;

interface DormHomeViewProps {
  // 호실(예: 408호). 서버 세션에 호실이 없어 지금은 넘어오지 않는다. 나중에 dorm API로 받는다(ADR 0005).
  roomLabel?: string;
  today?: Date;
  /** 안 읽은 알림이 있으면 종에 빨간 점을 단다. 페이지가 알림 개수로 정한다. */
  hasUnreadNotifications?: boolean;
  /** 당겨서 새로고침할 때 공지·일정과 함께 부른다(알림 개수처럼 페이지가 넘긴 값 갱신). */
  onRefresh?: () => Promise<unknown>;
}

export function DormHomeView({ roomLabel, today: todayProp, hasUnreadNotifications = false, onRefresh }: DormHomeViewProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<{ text: string; tone: 'neutral' | 'brand' } | null>(null);
  const showToast = (text: string, tone: 'neutral' | 'brand' = 'neutral') => setToast({ text, tone });
  const [today] = useState(() => todayProp ?? new Date());
  const notices = useDormNotices(today);
  const [latest] = notices.notices;
  const [yearMonth, setYearMonth] = useState(() => ({ year: today.getFullYear(), month: today.getMonth() }));
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(today));
  const [selectedYear, selectedMonth] = selectedDate.split('-').map(Number);
  const schedules = useDormSchedules(yearMonth, { year: selectedYear!, month: selectedMonth! - 1 });
  const scheduleStatus = schedules.isPending ? 'loading' : schedules.isError ? 'error' : 'ready';

  const refreshNotices = async () => {
    if (notices.isFetching) return;
    const result = await notices.refetch();
    // 새로 불러온 것은 반가운 소식이라 브랜드 파란색, 실패는 기본(어두운) 토스트로 띄운다.
    if (result.isError) showToast('공지를 불러오지 못했어요');
    else showToast('최신 공지를 불러왔어요', 'brand');
  };
  const refreshAll = () => Promise.all([
    refreshNotices(),
    queryClient.invalidateQueries({ queryKey: dormKeys.allSchedules() }),
    onRefresh?.(),
  ]);

  const emptyTone = notices.isPending ? 'loading' : notices.isError ? 'error' : 'empty';

  const openNotice = useOpenNotice(showToast);

  return (
    <main className="relative isolate min-h-dvh pb-[var(--bottom-nav-clearance)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] [background:var(--gradient-page)]" />
      <h2 className="sr-only">HM-01 홈</h2>
      <PageHeader
        title={<img src="/brand/irummate-wordmark-blue.png" alt="이룸매이트" className="block h-[var(--wordmark-height)] w-auto" />}
        actions={(
          <>
            <IconButton label="채팅" variant="ghost" size="sm" onClick={() => navigate(paths.chats)}>
              <DormIcon name="mail" className="size-[22px] text-fg-brand" />
            </IconButton>
            <IconButton label="알림" variant="ghost" size="sm" className="relative" onClick={() => navigate(paths.notifications)}>
              <DormIcon name="bell" className="size-[22px] text-fg-brand" />
              {hasUnreadNotifications ? (
                <span className="absolute right-[9px] top-[9px] size-2 rounded-pill bg-danger ring-2 ring-fg-on-brand">
                  <span className="sr-only">안 읽은 알림 있음</span>
                </span>
              ) : null}
            </IconButton>
          </>
        )}
      />

      <PullToRefresh onRefresh={refreshAll}>
        <div className="mx-auto w-full max-w-[480px]">
          <div className="px-5 pt-5">
            <p className="m-0 mt-1 inline-flex items-center gap-2 text-[18px] font-bold tracking-irum-normal text-fg-strong">
              <DormIcon name="building" className="size-6 text-fg-brand" />
              <span>생활관</span>
              {roomLabel ? <span className="text-fg-brand">{roomLabel}</span> : null}
            </p>
          </div>
          <div className="relative z-[1] mt-5 flex flex-col gap-7 px-5 pb-6">
            {latest ? <LatestNoticeCard notice={latest} onOpen={openNotice} /> : null}
            <NoticeSection
              notices={notices.notices}
              refreshing={notices.isFetching && !notices.isPending}
              onRefresh={() => void refreshNotices()}
              onOpen={openNotice}
              onShowAll={() => navigate(paths.notices)}
              emptyText={NOTICE_EMPTY_TEXT[emptyTone]}
              emptyTone={emptyTone}
            />
            <ScheduleSection
              events={schedules.events}
              today={today}
              yearMonth={yearMonth}
              onMonthChange={setYearMonth}
              selected={selectedDate}
              onSelect={setSelectedDate}
              status={scheduleStatus}
            />
          </div>
        </div>
      </PullToRefresh>
      <Toast open={toast !== null} position="above-nav" tone={toast?.tone} onDismiss={() => setToast(null)}>
        {toast?.text}
      </Toast>
    </main>
  );
}
