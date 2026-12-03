import { toMatchingBlock, type MatchingBlock } from '../model/matchingBlock';
import type { MatchCard } from '../model/matchCard';
import { toReactionView, type ReactionView } from '../model/reactionState';
import { useMatchingStatusQuery } from './useRecommendations';

export type MateProfileState =
  | { status: 'loading' }
  | { status: 'found'; card: MatchCard; reaction: ReactionView }
  // 목록에 없거나 내가 거절해 숨긴 사람
  | { status: 'notFound' }
  | { status: 'blocked'; block: MatchingBlock };

// 한 사람의 정보. 단건 조회 API가 없어 추천 목록에서 ID로 찾는다.
// 알림 등으로 바로 들어와 목록이 비어 있으면 목록을 불러온 뒤 찾는다.
export function useMateProfile(mateId: string): MateProfileState {
  const query = useMatchingStatusQuery();
  if (query.isPending) return { status: 'loading' };
  if (query.isError) return { status: 'blocked', block: toMatchingBlock(query.error) };
  const card = query.data.find((item) => item.userId === mateId);
  if (!card) return { status: 'notFound' };
  const reaction = toReactionView(card.matchStatus);
  if (reaction.hidden) return { status: 'notFound' };
  return { status: 'found', card, reaction };
}
