import { useCallback, useState } from 'react';

import { GlassCard, InlineEmpty, SkeletonList } from '@shared/ui';

import type { DormNotice } from '../model/types';
import { DormIcon } from './DormIcon';
import { MarqueeText } from './MarqueeText';
import { NewBadge } from './NoticeBadge';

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

/**
 * 긴 제목이 한꺼번에 흐르면 어지러워서, 넘치는 제목만 위에서부터 한 줄씩 차례로 한 바퀴 돌린다.
 * 마지막 줄이 끝나면 다시 첫 줄부터. 흐를 줄이 하나뿐이면 그 줄만 되풀이한다.
 */
function useMarqueeTurns(ids: string[]) {
  const [overflowing, setOverflowing] = useState<ReadonlySet<string>>(() => new Set());
  const [turn, setTurn] = useState(0);
  const order = ids.filter((id) => overflowing.has(id));
  const activeId = order.length > 0 ? order[turn % order.length] : undefined;

  const reportOverflow = useCallback((id: string, over: boolean) => {
    setOverflowing((previous) => {
      if (previous.has(id) === over) return previous;
      const next = new Set(previous);
      if (over) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const passEnded = useCallback(() => setTurn((value) => value + 1), []);

  return { activeId, turn, reportOverflow, passEnded };
}

export function NoticeSection({ notices, refreshing, onRefresh, onOpen, onShowAll, emptyText = '새 공지가 없어요', emptyTone = 'empty' }: NoticeSectionProps) {
  const marquee = useMarqueeTurns(notices.map((notice) => notice.id));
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
        <ul className="m-0 list-none divide-y divide-border-subtle p-0">
          {notices.map((notice) => (
            <li key={notice.id}>
              <button
                type="button"
                className="w-full py-3 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                onClick={() => onOpen(notice)}
              >
                <span className="flex h-[22px] items-center">
                  {/* 배지 뒤 4px + 제목 상자 안쪽 8px(흐려지는 폭) = 배지와 제목 사이 경계 */}
                  {notice.isNew ? <span className="mr-1 flex shrink-0 items-center"><NewBadge /></span> : null}
                  <MarqueeText
                    text={notice.title}
                    bleedLeft={!notice.isNew}
                    playing={marquee.activeId === notice.id}
                    pass={marquee.activeId === notice.id ? marquee.turn : 0}
                    onOverflowChange={(over) => marquee.reportOverflow(notice.id, over)}
                    onPassEnd={marquee.passEnded}
                    className="flex-1 text-body font-semibold leading-[22px] text-fg-strong"
                  />
                  {/* 제목이 잘리는 곳과 날짜 사이 16px = 날짜와 카드 오른쪽 끝 사이 16px */}
                  <span className="shrink-0 pl-4 text-micro text-fg-subtle">{notice.postedAt}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </GlassCard>
    </section>
  );
}
