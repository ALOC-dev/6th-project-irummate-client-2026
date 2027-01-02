import { GlassCard, InlineEmpty, SkeletonList } from '@shared/ui';

import type { DormNotice } from '../model/types';
import { DormIcon } from './DormIcon';
import { NoticeRows } from './NoticeRows';

interface NoticeSectionProps {
  notices: DormNotice[];
  refreshing: boolean;
  onRefresh: () => void;
  onOpen: (notice: DormNotice) => void;
  onShowAll: () => void;
  /** 공지가 없을 때 카드 안에 보일 문구(불러오는 중·실패·없음) */
  emptyText?: string;
  /** 빈 카드 모양: loading은 글자만, error는 빨간 아이콘 */
  emptyTone?: 'loading' | 'empty' | 'error';
}

export function NoticeSection({ notices, refreshing, onRefresh, onOpen, onShowAll, emptyText = '새 공지가 없어요', emptyTone = 'empty' }: NoticeSectionProps) {
  return (
    <section aria-labelledby="notice-heading">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center">
          <h2 id="notice-heading" className="m-0 text-[18px] font-bold text-fg-strong">기숙사 공지</h2>
          <button
            type="button"
            className={[
              'flex size-9 items-center justify-center rounded-pill bg-transparent',
              'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              refreshing ? 'text-fg-brand' : 'text-fg-muted',
            ].join(' ')}
            aria-label="공지 새로고침"
            aria-busy={refreshing}
            onClick={onRefresh}
          >
            <DormIcon name="refresh" className={['size-4', refreshing ? 'animate-spin motion-reduce:animate-none' : ''].join(' ')} />
          </button>
        </div>
        <button
          type="button"
          className="rounded-pill text-[13px] font-semibold text-fg-link focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          onClick={onShowAll}
        >
          전체보기
        </button>
      </div>
      <GlassCard padding="none" className="px-4 py-1">
        {notices.length === 0 ? (
          emptyTone === 'loading' ? (
            <SkeletonList variant="text" count={4} label={emptyText} />
          ) : (
            <InlineEmpty
              icon={emptyTone === 'error' ? 'cloud-warning' : 'tray'}
              tone={emptyTone === 'error' ? 'error' : 'empty'}
              title={emptyText}
              className="py-4"
            />
          )
        ) : null}
        <NoticeRows notices={notices} onOpen={onOpen} />
      </GlassCard>
    </section>
  );
}
