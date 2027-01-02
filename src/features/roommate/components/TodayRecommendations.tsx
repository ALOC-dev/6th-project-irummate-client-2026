import { useState, type ReactNode } from 'react';

import { PageDots, SnapCarousel } from '@shared/ui';

import type { MatchCard } from '../model/matchCard';
import { preservedIndex } from '../model/preservedIndex';
import { toReactionView } from '../model/reactionState';
import { BlurReveal } from './BlurReveal';
import { CardRelationMark, RecommendationCardBody } from './RecommendationCard';
import { RoommateIcon } from './RoommateIcon';

interface TodayRecommendationsProps {
  cards: readonly MatchCard[];
  revealedIds: ReadonlySet<string>;
  onReveal(cardId: string): void;
  // 공개한 카드를 누르면 프로필로 간다(페이지가 이동을 정한다).
  onOpen(cardId: string): void;
}

const LABEL = '오늘의 추천';

// 오늘의 추천 3장을 가로로 넘긴다(v1.6 MC-01). 이전·다음 버튼, 점 표시.
// 목록이 새로 와도(좋아요 등) 보던 사람을 계속 보여 준다(1학기 getPreservedIndex).
export function TodayRecommendations({ cards, revealedIds, onReveal, onOpen }: TodayRecommendationsProps) {
  const [current, setCurrent] = useState<{ index: number; userId: string | null }>({ index: 0, userId: null });
  const index = preservedIndex(cards, current.userId, current.index);
  const go = (next: number) => setCurrent({ index: next, userId: cards[next]?.userId ?? null });

  const arrow = (direction: 'prev' | 'next'): ReactNode => {
    const target = direction === 'prev' ? index - 1 : index + 1;
    if (target < 0 || target >= cards.length) return null;
    return (
      <button
        type="button"
        aria-label={direction === 'prev' ? '이전 추천' : '다음 추천'}
        onClick={() => go(target)}
        className={[
          // 누르는 영역은 44px. 아이콘 가운데는 이전처럼 카드 바깥 10px에 둔다.
          'absolute top-1/2 z-[2] flex h-11 w-11 -translate-y-1/2 items-center justify-center text-ink-500',
          direction === 'prev' ? '-left-8' : '-right-8',
        ].join(' ')}
      >
        <RoommateIcon name={direction === 'prev' ? 'chevron-left' : 'chevron-right'} className="size-[22px]" />
      </button>
    );
  };

  return (
    <div>
      <div className="relative">
        <SnapCarousel index={index} onIndexChange={go} label={LABEL} className="-mx-5 scroll-px-5 gap-3 px-5 pb-10 pt-6" slideClassName="py-0">
          {cards.map((card, position) => {
            const revealed = revealedIds.has(card.userId);
            const { notice } = toReactionView(card.matchStatus);
            return (
              <div
                key={card.userId}
                className="relative rounded-card bg-glass-card shadow-glass ring-1 ring-inset ring-glass-edge [backdrop-filter:var(--glass-filter)]"
              >
                <BlurReveal
                  revealed={revealed}
                  onReveal={() => onReveal(card.userId)}
                  revealLabel={`${position + 1}번째 추천 카드 확인하기`}
                >
                  <button
                    type="button"
                    onClick={() => onOpen(card.userId)}
                    className="block w-full rounded-card text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                  >
                    <RecommendationCardBody card={card} active={revealed} />
                    {notice ? <p className="m-0 px-4 pb-4 text-caption text-fg-muted">{notice}</p> : null}
                  </button>
                </BlurReveal>
                {revealed ? (
                  <span className="absolute right-3 top-3">
                    <CardRelationMark card={card} />
                  </span>
                ) : null}
              </div>
            );
          })}
        </SnapCarousel>
        {arrow('prev')}
        {arrow('next')}
      </div>
      {cards.length > 1 ? (
        <PageDots count={cards.length} index={index} onSelect={go} label={LABEL} className="mt-3.5 justify-center" />
      ) : null}
    </div>
  );
}
