import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { isAppError } from '@shared/api';

import {
  getConfirmedContact,
  match,
  MATCHING_ERROR_CODES,
  sendConfirm,
  sendHeartOrRejectToReceiver,
  type MatchReaction,
} from '../api/matchingApi';
import { roommateQueryKeys } from '../api/queryKeys';
import type { MatchCard } from '../model/matchCard';
import { isStaleReaction } from '../model/matchingBlock';
import type { MatchCardStatus } from '../model/reactionState';
import { statusAfterConfirm, statusAfterReaction } from '../model/reactionTransition';

function cardStatus(client: QueryClient, mateId: string): string | null {
  const cards = client.getQueryData<MatchCard[]>(roommateQueryKeys.recommendations());
  return cards?.find((card) => card.userId === mateId)?.matchStatus ?? null;
}

// 서버가 받아들인 뒤에만 캐시를 바꾼다(거절은 되돌릴 수 없어 미리 바꾸지 않는다).
function setCardStatus(client: QueryClient, mateId: string, next: MatchCardStatus): void {
  client.setQueryData<MatchCard[]>(roommateQueryKeys.recommendations(), (cards) =>
    cards?.map((card) => (card.userId === mateId ? { ...card, matchStatus: next } : card)),
  );
}

function refreshRecommendations(client: QueryClient) {
  return client.invalidateQueries({ queryKey: roommateQueryKeys.recommendations() });
}

export interface ReactionInput {
  mateId: string;
  reaction: MatchReaction;
}

// 좋아요·거절(매칭 제외·거절하기). 성공하면 바뀐 내 카드 상태를 돌려준다.
// 페이지는 이 값으로 결과 화면(매칭 성사·좋아요 보냄)으로 갈지 정한다.
// 409(상대가 먼저 상태를 바꿈)이면 목록을 다시 받고 오류를 그대로 넘긴다(isStaleReaction으로 안내).
export function useMatchReaction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ mateId, reaction }: ReactionInput): Promise<MatchCardStatus | null> => {
      const before = cardStatus(client, mateId);
      await sendHeartOrRejectToReceiver(mateId, reaction);
      const next = before === null ? null : statusAfterReaction(before, reaction);
      if (next) setCardStatus(client, mateId, next);
      return next;
    },
    onSettled: (_data, error) => (error === null || isStaleReaction(error) ? refreshRecommendations(client) : undefined),
  });
}

// 최종 확정. 성공하면 목록을 다시 받는다(둘 다 확정됐는지는 서버만 안다).
export function useConfirmMatch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (mateId: string) => {
      const before = cardStatus(client, mateId);
      await sendConfirm(mateId);
      const next = before === null ? null : statusAfterConfirm(before);
      if (next) setCardStatus(client, mateId, next);
    },
    onSettled: (_data, error) => (error === null || isStaleReaction(error) ? refreshRecommendations(client) : undefined),
  });
}

// 서로 확정하고 둘 다 제공에 동의한 상대의 연락처. 그 전에는 부르지 않는다(403). 시트를 닫으면 남겨 두지 않는다.
export function useConfirmedContact(mateId: string, enabled: boolean, grant = '') {
  return useQuery({
    queryKey: roommateQueryKeys.confirmedContact(mateId, grant),
    queryFn: () => getConfirmedContact(mateId),
    enabled,
    gcTime: 0,
    retry: false,
  });
}

// 오늘의 추천 받기(하루 한 번). 성공하면 목록을 다시 받는다.
// 이미 받았다는 409(다른 기기에서 먼저 받음·목록 캐시가 오래됨)도 목록을 다시 받아 카드로 바꾼다.
export function useRequestTodayMatch() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: match,
    onSettled: (_data, error) =>
      error === null || (isAppError(error) && error.code === MATCHING_ERROR_CODES.alreadyRecommendedToday)
        ? refreshRecommendations(client)
        : undefined,
  });
}
