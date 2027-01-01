// 추천 목록 하나로 "오늘의 추천"과 "모든 추천"을 만든다. 서버 요청은 한 번이고 화면별 가공은 여기서 한다.
//
// - 오늘의 추천: 추천일(한국 날짜)이 오늘인 카드. 서버 순서(점수 높은 순)를 지킨다.
// - 모든 추천: 공개한 오늘 카드 + 이전 추천. 아직 공개하지 않은 오늘 카드는 빠진다.
//   순서는 나를 좋아한 사람 → 오늘 공개한 카드 → 이전 추천이고, 같은 묶음 안은 서버 순서다.
// - 숨김 상태(내가·상대가 거절함)는 두 목록 모두에서 뺀다.
import { isConfirmedOnly, type MatchCard } from './matchCard';
import { kstDateOf, kstToday } from './kstDate';
import { toReactionView } from './reactionState';

export type LikeFilter = 'all' | 'likedMe' | 'likedByMe';

export interface RecommendationGroups {
  today: MatchCard[];
  all: MatchCard[];
}

export interface GroupOptions {
  now: Date;
  // 오늘 공개한 카드의 상대 ID
  revealedIds: ReadonlySet<string>;
  filter: LikeFilter;
}

export function matchesFilter(card: MatchCard, filter: LikeFilter): boolean {
  if (filter === 'all') return true;
  const reaction = toReactionView(card.matchStatus);
  return filter === 'likedMe' ? reaction.likedMe : reaction.likedByMe;
}

export function isRecommendedToday(card: MatchCard, now: Date): boolean {
  // 확정 관계만 남은 카드는 추천 카드로 보일 내용이 없어 목록에만 둔다.
  return !isConfirmedOnly(card) && kstDateOf(card.matchDate) === kstToday(now);
}

export function groupRecommendations(cards: readonly MatchCard[], { now, revealedIds, filter }: GroupOptions): RecommendationGroups {
  const visible = cards.filter((card) => !toReactionView(card.matchStatus).hidden);
  const today = visible.filter((card) => isRecommendedToday(card, now));

  const rank = (card: MatchCard): number => {
    if (toReactionView(card.matchStatus).likedMe) return 0;
    return isRecommendedToday(card, now) ? 1 : 2;
  };
  const all = visible
    .filter((card) => !isRecommendedToday(card, now) || revealedIds.has(card.userId))
    .filter((card) => matchesFilter(card, filter))
    .map((card, index) => ({ card, index }))
    .sort((a, b) => rank(a.card) - rank(b.card) || a.index - b.index)
    .map(({ card }) => card);

  return { today, all };
}
