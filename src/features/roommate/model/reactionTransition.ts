// 좋아요·거절·확정이 성공한 뒤 내 카드 상태. 목록을 다시 받기 전에 캐시를 먼저 바꿔 화면이 바로 따라오게 한다.
// 서버가 받아들인 경우만 부른다. 여기서 모르는 조합이면 null(캐시를 건드리지 않고 다시 받는다).
import type { MatchReaction } from '../api/matchingApi';
import type { MatchCardStatus } from './reactionState';

const AFTER_HEART: Partial<Record<MatchCardStatus, MatchCardStatus>> = {
  RECOMMENDED: 'HEART_SENT',
  HEART_RECEIVED: 'HEART_MATCHED',
};

// 최종 확정 전에는 누구나 거절할 수 있다(ADR 0013).
const REJECTABLE: readonly MatchCardStatus[] = [
  'RECOMMENDED',
  'HEART_SENT',
  'HEART_RECEIVED',
  'HEART_MATCHED',
  'CONFIRM_PENDING',
];

export function statusAfterReaction(status: string, reaction: MatchReaction): MatchCardStatus | null {
  if (reaction === 'HEART') return AFTER_HEART[status as MatchCardStatus] ?? null;
  return (REJECTABLE as readonly string[]).includes(status) ? 'REJECTED_BY_ME' : null;
}

// 확정: 매칭 성사면 한쪽 확정(내가 먼저). 이미 한쪽 확정이면 상대가 먼저 했는지 내가 했는지 몰라 다시 받는다.
export function statusAfterConfirm(status: string): MatchCardStatus | null {
  return status === 'HEART_MATCHED' ? 'CONFIRM_PENDING' : null;
}
