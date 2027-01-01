import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { getMatchingStatus } from '../api/matchingApi';
import { roommateQueryKeys } from '../api/queryKeys';
import { kstToday } from '../model/kstDate';
import { toMatchingBlock, type MatchingBlock } from '../model/matchingBlock';
import { groupRecommendations, type LikeFilter, type RecommendationGroups } from '../model/recommendationGroups';
import type { MatchCard } from '../model/matchCard';
import { revealedCards } from '../model/revealedCards';
import { useMatchingPhase } from './useMatchingPhase';

// 추천 목록 쿼리. 매칭 탭·프로필·결과 화면이 같은 키를 나눠 쓴다(요청 한 번).
export function useMatchingStatusQuery(enabled = true) {
  return useQuery({ queryKey: roommateQueryKeys.recommendations(), queryFn: getMatchingStatus, enabled });
}

// 기숙사 인증을 마치지 않은 회원에게 이미 확정한 상대가 있는지(매칭 기간에만 조회된다).
// 서버는 추천 자격이 없어도 확정 관계가 있으면 그 카드만 주고, 없으면 403이다.
export function useHasConfirmedMate(): { isLoading: boolean; hasConfirmedMate: boolean } {
  const schedule = useMatchingPhase();
  const matching = schedule.status === 'ready' && schedule.phase === 'matching';
  const query = useMatchingStatusQuery(matching);
  return {
    isLoading: schedule.status === 'loading' || (matching && query.isPending),
    hasConfirmedMate: matching && query.isSuccess && query.data.length > 0,
  };
}

// 차단한 상대의 카드와 연락처를 이 기기에서 바로 지운다. 다시 받기에 실패해도 이전 정보가 남지 않고,
// 차단 전에 보낸 조회의 늦은 응답도 버린다.
export function useForgetMate(): (mateId: string) => void {
  const client = useQueryClient();
  return useCallback(
    (mateId) => {
      const queryKey = roommateQueryKeys.recommendations();
      client.removeQueries({ queryKey: roommateQueryKeys.confirmedContacts(mateId) });
      void client.cancelQueries({ queryKey }).then(() => {
        client.setQueryData<MatchCard[]>(queryKey, (cards) => cards?.filter((card) => card.userId !== mateId));
        return client.invalidateQueries({ queryKey });
      });
    },
    [client],
  );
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
