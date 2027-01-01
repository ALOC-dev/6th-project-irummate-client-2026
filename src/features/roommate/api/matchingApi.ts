// 룸메이트 매칭 API. 경로와 함수 이름은 서버 MatchingController에 맞춘다.
// 상대 ID(receiverId)는 서버가 준 카드 userId 문자열을 그대로 보낸다.
import { apiClient, unwrap, unwrapList, type ApiEnvelope } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import { toMatchCards, type MatchCard } from '../model/matchCard';

type MatchingRequest = components['schemas']['MatchingRequestDto'];
type MatchConfirmRequest = components['schemas']['MatchConfirmRequestDto'];

export const MATCHING_ERROR_CODES = {
  // 403
  matchNotOpen: 'MATCH_NOT_OPEN',
  surveyRequired: 'SURVEY_REQUIRED',
  certificationRequired: 'CERTIFICATION_REQUIRED',
  // 인증·설문·추천 제공 동의 중 빠진 것이 있음
  consentRequired: 'CONSENT_REQUIRED',
  // 404
  candidateNotFound: 'MATCH_CANDIDATE_NOT_FOUND',
  matchDateNotFound: 'MATCH_DATE_NOT_FOUND',
  // 409
  alreadyRecommendedToday: 'MATCH_ALREADY_REROLLED_TODAY',
  matchInProgress: 'MATCH_IN_PROGRESS',
  heartAlreadySent: 'HEART_ALREADY_SENT',
  notHeartable: 'NOT_HEARTABLE_STATUS',
  notRejectable: 'NOT_REJECTABLE_STATUS',
  notConfirmable: 'NOT_CONFIRMABLE_STATUS',
  alreadyConfirmed: 'ALREADY_CONFIRMED',
} as const;

export type MatchReaction = 'HEART' | 'REJECT';

// GET /api/matching/status: 내 매칭 카드 목록(오늘 추천 + 이전 추천). 매칭 기간·인증·설문이 필요하다(403).
export async function getMatchingStatus(): Promise<MatchCard[]> {
  const response = await apiClient.get<ApiEnvelope<unknown[] | null>>('/api/matching/status');
  return toMatchCards(unwrapList(response.data));
}

// POST /api/matching/match: 오늘의 추천 받기. 사용자가 버튼으로 부른다. 하루 한 번(409), 후보 없음(404).
export async function match(): Promise<void> {
  await apiClient.post('/api/matching/match');
}

// PATCH /api/matching/requests: 좋아요(HEART) 또는 매칭 제외(REJECT)
export async function sendHeartOrRejectToReceiver(receiverId: string, matchStatus: MatchReaction): Promise<void> {
  const body: MatchingRequest = { receiverId, matchStatus };
  await apiClient.patch('/api/matching/requests', body);
}

// PATCH /api/matching/requests/confirm: 최종 확정 의사 전달. 둘 다 확정하면 룸메이트 확정이다.
export async function sendConfirm(receiverId: string): Promise<void> {
  const body: MatchConfirmRequest = { receiverId };
  await apiClient.patch('/api/matching/requests/confirm', body);
}

export interface ConfirmedContact {
  partnerName: string;
  partnerPhoneNumber: string;
}

// GET /api/matching/requests/{receiverId}/contact: 서로 확정한 상대의 연락처. 확정 전이면 403.
export async function getConfirmedContact(receiverId: string): Promise<ConfirmedContact> {
  const response = await apiClient.get<ApiEnvelope<Record<string, unknown> | null>>(
    `/api/matching/requests/${encodeURIComponent(receiverId)}/contact`,
  );
  const data = unwrap(response.data) ?? {};
  const { partnerName, partnerPhoneNumber } = data;
  if (typeof partnerName !== 'string' || typeof partnerPhoneNumber !== 'string') {
    throw new Error('확정 상대 연락처 응답을 읽을 수 없습니다.');
  }
  return { partnerName, partnerPhoneNumber };
}
