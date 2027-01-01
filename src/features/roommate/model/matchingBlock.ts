// 매칭 화면이 막히는 이유(서버 403 등) → 화면 상태. 같은 403이라도 안내가 다르다.
import { isAppError } from '@shared/api';

import { MATCHING_ERROR_CODES } from '../api/matchingApi';

// surveyRequired 설문 필요, notOpen 매칭 기간 아님, certificationRequired 기숙사 인증 필요(심사 중 포함),
// consentRequired 추천에 필요한 개인정보 동의 없음,
// network 연결 끊김, unknown 그 밖(다시 시도)
export type MatchingBlock = 'surveyRequired' | 'notOpen' | 'certificationRequired' | 'consentRequired' | 'network' | 'unknown';

const BY_CODE: Record<string, MatchingBlock> = {
  [MATCHING_ERROR_CODES.surveyRequired]: 'surveyRequired',
  [MATCHING_ERROR_CODES.matchNotOpen]: 'notOpen',
  // 매칭 기간이 아직 설정되지 않음: 화면에는 기간 아님과 같게 보인다.
  [MATCHING_ERROR_CODES.matchDateNotFound]: 'notOpen',
  [MATCHING_ERROR_CODES.certificationRequired]: 'certificationRequired',
  [MATCHING_ERROR_CODES.consentRequired]: 'consentRequired',
};

export function toMatchingBlock(error: unknown): MatchingBlock {
  if (!isAppError(error)) return 'unknown';
  if (error.kind === 'network') return 'network';
  return (error.code && BY_CODE[error.code]) || 'unknown';
}

// 좋아요·거절·확정이 409로 거절됨: 다른 사람(또는 다른 기기)이 먼저 상태를 바꿨다. 목록을 다시 받는다.
// 403 CONSENT_REQUIRED도 같다. 서버는 나와 상대 중 누구의 동의가 빠졌는지 구분하지 않으며, 내 동의가 빠졌으면 다시 받은 목록이 동의를 안내한다.
const STALE_CODES: readonly string[] = [
  MATCHING_ERROR_CODES.heartAlreadySent,
  MATCHING_ERROR_CODES.notHeartable,
  MATCHING_ERROR_CODES.notRejectable,
  MATCHING_ERROR_CODES.notConfirmable,
  MATCHING_ERROR_CODES.alreadyConfirmed,
  MATCHING_ERROR_CODES.consentRequired,
];

export function isStaleReaction(error: unknown): boolean {
  return isAppError(error) && error.code !== undefined && STALE_CODES.includes(error.code);
}
