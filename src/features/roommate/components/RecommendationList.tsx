import { profileAvatarSrc } from '@shared/lib';
import { Avatar, FilterChip, GlassCard, MetaLine, splitMeta } from '@shared/ui';

import { MATCH_COPY } from '../config/matchCopy';
import { displayScore } from '../model/compatibility';
import { isConfirmedOnly, type MatchCard } from '../model/matchCard';
import { toReactionView } from '../model/reactionState';
import type { LikeFilter } from '../model/recommendationGroups';
import { ConfirmedMark } from './ConfirmedMark';
import { RelationMark, RoommateIcon } from './RoommateIcon';

const FILTERS: readonly LikeFilter[] = ['all', 'likedMe', 'likedByMe'];

const EMPTY_TEXT: Record<LikeFilter, string> = {
  all: MATCH_COPY.emptyAll,
  likedMe: MATCH_COPY.emptyLikedMe,
  likedByMe: MATCH_COPY.emptyLikedByMe,
};

interface RecommendationListProps {
  cards: readonly MatchCard[];
  filter: LikeFilter;
  onFilterChange(filter: LikeFilter): void;
  onOpen(cardId: string): void;
}

// 아바타 옆 관계 표시: 나를 좋아함은 왼쪽 아래, 내가 좋아함·매칭은 오른쪽 아래(v1.6).
function RowMarks({ card }: { card: MatchCard }) {
  const { relation } = toReactionView(card.matchStatus);
  if (relation === 'matched' || relation === 'confirmed') {
    return <span className="absolute -bottom-1 -right-1.5"><RelationMark kind="matched" /></span>;
  }
  if (relation === 'sent') return <span className="absolute -bottom-1 -right-1.5"><RelationMark kind="sent" /></span>;
  if (relation === 'received') return <span className="absolute -bottom-1 -right-1.5"><RelationMark kind="received" /></span>;
  return null;
}

// "모든 추천" 제목·개수, 필터 3개, 목록(v1.6 MC-01). 줄을 누르면 프로필로 간다.
export function RecommendationList({ cards, filter, onFilterChange, onOpen }: RecommendationListProps) {
  return (
    <section aria-labelledby="all-recommendations-title" className="pb-6">
      <h2 id="all-recommendations-title" className="m-0 mb-2.5 flex items-center gap-1.5 text-title-3 font-bold text-fg-strong">
        {MATCH_COPY.allTitle}
        <span className="font-semibold text-fg-subtle">{cards.length}</span>
      </h2>
      {/* 아래 여백을 넉넉히 두어 고른 칩의 그림자가 스크롤 영역에서 잘리지 않게 한다. */}
      <div className="-mx-5 -mb-[22px] flex gap-2 overflow-x-auto px-5 pb-9 pt-2 [scrollbar-width:none]">
        {FILTERS.map((key) => (
          <FilterChip key={key} selected={filter === key} onClick={() => onFilterChange(key)}>
            {MATCH_COPY.filters[key]}
          </FilterChip>
        ))}
      </div>
      <GlassCard padding="none">
        {cards.length === 0 ? (
          <p className="m-0 px-4 py-10 text-center text-body-sm text-fg-muted">{EMPTY_TEXT[filter]}</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {cards.map((card, position) => {
              const score = displayScore(card.matchPercentage);
              const confirmedOnly = isConfirmedOnly(card);
              const notice = confirmedOnly ? MATCH_COPY.confirmed : toReactionView(card.matchStatus).notice;
              return (
                <li key={card.userId} className={position > 0 ? 'border-t border-border-subtle' : undefined}>
                  <button
                    type="button"
                    onClick={() => onOpen(card.userId)}
                    className="flex min-h-[72px] w-full items-center gap-5 px-4 py-4 text-left focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                  >
                    <span className="relative inline-flex shrink-0">
                      {confirmedOnly ? <ConfirmedMark className="size-12" /> : (
                        <>
                          <Avatar name={card.displayName} src={profileAvatarSrc(card.imageUrl)} size={48} decorative />
                          <RowMarks card={card} />
                        </>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-bold text-fg-strong">{card.displayName}</span>
                      <span className="mt-0.5 block truncate text-caption text-fg-muted">
                        {notice ?? (card.department ? <MetaLine items={splitMeta(card.department)} accentLast /> : '')}
                      </span>
                    </span>
                    {score === null ? null : (
                      <span className="text-body font-extrabold tracking-irum-tight text-primary-strong tabular-nums">{score}%</span>
                    )}
                    <RoommateIcon name="chevron-right" className="size-5 text-fg-subtle" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>
    </section>
  );
}
