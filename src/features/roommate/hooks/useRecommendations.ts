import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { getMatchingStatus } from '../api/matchingApi';
import { roommateQueryKeys } from '../api/queryKeys';
import { kstToday } from '../model/kstDate';
import { toMatchingBlock, type MatchingBlock } from '../model/matchingBlock';
import { groupRecommendations, type LikeFilter, type RecommendationGroups } from '../model/recommendationGroups';
import { revealedCards } from '../model/revealedCards';

// 추천 목록 쿼리. 매칭 탭·프로필·결과 화면이 같은 키를 나눠 쓴다(요청 한 번).
export function useMatchingStatusQuery(enabled = true) {
  return useQuery({ queryKey: roommateQueryKeys.recommendations(), queryFn: getMatchingStatus, enabled });
}

export interface UseRecommendationsOptions {
  // 오늘 카드 공개 기록을 사용자별로 나누는 값(페이지가 세션에서 넘긴다)
  userId: string;
  filter: LikeFilter;
  // 매칭 기간이 아니면 페이지가 false로 넘겨 목록을 부르지 않는다.
  enabled?: boolean;
  now?: Date;
}

export interface Recommendations extends RecommendationGroups {
  isLoading: boolean;
  // 목록을 못 받은 이유(설문 필요·기간 아님 등). 받았으면 null.
  block: MatchingBlock | null;
  revealedIds: ReadonlySet<string>;
  // 오늘의 추천 카드를 눌러 공개한다. 공개한 카드만 "모든 추천"에 올라간다.
  reveal(cardId: string): void;
  refetch(): void;
}

interface Revealed {
  // 사용자·날짜가 바뀌면 기기 기록을 다시 읽는다.
  key: string;
  ids: ReadonlySet<string>;
}

export function useRecommendations({ userId, filter, enabled = true, now }: UseRecommendationsOptions): Recommendations {
  const query = useMatchingStatusQuery(enabled);
  const at = now ?? new Date();
  const today = kstToday(at);
  const key = `${userId}|${today}`;
  const [revealed, setRevealed] = useState<Revealed>(() => ({ key, ids: revealedCards.read(userId, today) }));
  const revealedIds = revealed.key === key ? revealed.ids : revealedCards.read(userId, today);

  const reveal = useCallback(
    (cardId: string) => setRevealed({ key, ids: revealedCards.reveal(userId, today, cardId) }),
    [key, userId, today],
  );
  const { refetch } = query;
  const refetchList = useCallback(() => void refetch(), [refetch]);

  return {
    // 카드가 많아야 수십 장이라 렌더마다 다시 나눈다.
    ...groupRecommendations(query.data ?? [], { now: at, revealedIds, filter }),
    isLoading: enabled && query.isPending,
    block: query.isError ? toMatchingBlock(query.error) : null,
    revealedIds,
    reveal,
    refetch: refetchList,
  };
}
