import { useState, type ReactNode } from 'react';

import { paths } from '@app/router/paths';
import { useGoBack } from '@shared/lib';
import { Button, EmptyState, GlassCard, IconButton, PageHeader, SkeletonList, Toast } from '@shared/ui';

import { useDormNoticeList } from '../hooks/useDormNotices';
import { useOpenNotice } from '../hooks/useOpenNotice';
import { NoticeRows } from './NoticeRows';

interface NoticeListViewProps {
  /** 뒤로 아이콘. 다른 feature의 아이콘이라 페이지가 골라 넘긴다. */
  backIcon: ReactNode;
  today?: Date;
}

/** 전체 공지(홈의 "전체보기"). 홈의 공지 카드와 같은 한 줄 형식이고, 오래된 공지만 날짜에 연도를 붙인다. */
export function NoticeListView({ backIcon, today: todayProp }: NoticeListViewProps) {
  const goBack = useGoBack(paths.home);
  const [today] = useState(() => todayProp ?? new Date());
  const [toast, setToast] = useState('');
  const openNotice = useOpenNotice(setToast);
  const { notices, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, isFetchNextPageError } = useDormNoticeList(today);

  return (
    <main className="min-h-dvh break-keep pb-[calc(1.25rem+var(--safe-area-bottom))]">
      <h2 className="sr-only">HM-03 기숙사 공지</h2>
      <PageHeader
        title="기숙사 공지"
        titleSize="compact"
        align="center"
        leading={(
          <IconButton label="뒤로" variant="glass" size="sm" onClick={goBack}>
            <span className="size-5.5 text-fg-strong [&>*]:size-full">{backIcon}</span>
          </IconButton>
        )}
      />

      <div className="mx-auto w-full max-w-[480px] px-5 pt-3" aria-busy={isPending || undefined}>
        {isPending ? (
          <SkeletonList label="공지를 불러오는 중이에요" variant="text" count={8} />
        ) : isError && notices.length === 0 ? (
          <EmptyState
            tone="error"
            title="공지를 불러오지 못했어요"
            description="잠시 후 다시 시도해 주세요."
            action={<Button variant="secondary" size="sm" onClick={() => void refetch()}>다시 시도</Button>}
          />
        ) : notices.length === 0 ? (
          <EmptyState art="sleep" title="올라온 공지가 없어요" description="새 공지가 올라오면 여기에서 볼 수 있어요." />
        ) : (
          <GlassCard padding="none" className="px-4 py-1">
            <NoticeRows label="기숙사 공지 목록" notices={notices} onOpen={openNotice} />
          </GlassCard>
        )}
        {hasNextPage && notices.length > 0 ? (
          <div className="flex flex-col items-center gap-1 pt-4">
            {isFetchNextPageError ? <p role="alert" className="m-0 text-caption text-fg-subtle">공지를 더 불러오지 못했어요</p> : null}
            <Button variant="ghost" size="sm" loading={isFetchingNextPage} onClick={() => void fetchNextPage()}>
              이전 공지 더 보기
            </Button>
          </div>
        ) : null}
      </div>

      <Toast open={Boolean(toast)} onDismiss={() => setToast('')}>{toast}</Toast>
    </main>
  );
}
