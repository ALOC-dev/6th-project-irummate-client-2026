import { AppError } from '@shared/api';
import type { components } from '@shared/api/generated/schema';

import type { MateParticipation, MatePost, MatePostDraft, MateRecruitmentStatus } from './types';

export type ServerRecruitment = components['schemas']['RecruitmentResponseDto'];
export type ServerRecruitmentDetail = components['schemas']['RecruitmentDetailResponseDto'];
export type ServerRecruitmentCursor = components['schemas']['RecruitmentCursorDto'];
export type ServerBookmarkCursor = components['schemas']['RecruitmentBookmarkCursorDto'];
export type ServerRecruitmentCreateRequest = components['schemas']['RecruitmentCreateRequestDto'];

// 서버의 나간(LEFT)·내보내진(REMOVED) 사람은 화면에서는 참여하지 않은 사람이다.
// 다시 참여할 수 있는지는 서버의 joinable로 따로 본다.
function toParticipation(value: ServerRecruitment['participating']): MateParticipation {
  if (value === 'MINE' || value === 'JOINED') return value;
  return 'NONE';
}

function toStatus(value: ServerRecruitment['status']): MateRecruitmentStatus {
  if (value === 'ENDED') return 'COMPLETED';
  return value ?? 'OPEN';
}

/**
 * 서버 모집 글 → 화면 모집 글. 서버 글에는 본문이 없어 content는 빈 글자다.
 * 공동구매 금액: 서버의 amount(FIXED는 1인 금액, SPLIT은 총액)를 estimatedFee로 옮긴다.
 * 서버의 estimatedFee(1인 예상 금액)는 화면이 같은 규칙(estimateFeePerPerson)으로 다시 계산한다.
 * ID가 없는 글은 참여·저장할 수 없으므로 기본값으로 채우지 않고 오류로 본다.
 */
export function toMatePost(server: ServerRecruitment | ServerRecruitmentDetail): MatePost {
  if (!server.recruitmentId) throw new AppError({ kind: 'server' });
  const post: MatePost = {
    recruitmentId: server.recruitmentId,
    category: server.category ?? 'OTHER',
    title: server.title ?? '',
    content: '',
    status: toStatus(server.status),
    authorNickname: server.authorNickname ?? '',
    activityAt: server.activityAt ?? '',
    deadlineAt: server.deadlineAt ?? '',
    nowParticipants: server.nowParticipants ?? 0,
    maxParticipants: server.maxParticipants ?? 0,
    full: server.full ?? false,
    createdAt: server.createdAt ?? '',
    participating: toParticipation(server.participating),
    bookmarked: server.bookmarked ?? false,
  };
  if (server.authorId) post.authorId = server.authorId;
  if (server.place) post.place = server.place;
  if (server.amount !== undefined && server.amount !== null) post.estimatedFee = server.amount;
  if (server.priceType) post.priceType = server.priceType;
  if (server.joinable !== undefined) post.joinable = server.joinable;
  if (server.authorWithdrawn) post.authorWithdrawn = true;
  return post;
}

/** 작성 폼의 일시('YYYY-MM-DDTHH:mm', 기기 시각) → 서버 시각(한국 시각, 시간대 표시 없음) */
export function toServerDateTime(value: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
}

/**
 * 작성 폼 → 서버 작성 요청.
 * 서버는 본문(content)과 모집 마감(deadlineAt)을 받지 않는다. 마감은 서버가 활동 30분 전으로 정한다.
 * 공동구매만 금액을 보내고, 폼의 예상 비용은 총액이라 SPLIT(N빵)으로 보낸다. 장소는 공동구매에 보내지 않는다.
 */
export function toCreateRequest(draft: MatePostDraft): ServerRecruitmentCreateRequest {
  const groupBuy = draft.category === 'GROUP_BUY';
  const request: ServerRecruitmentCreateRequest = {
    category: draft.category,
    title: draft.title.trim(),
    activityAt: toServerDateTime(draft.activityAt),
    maxParticipants: draft.maxParticipants,
  };
  const place = draft.place.trim();
  if (!groupBuy && place) request.place = place;
  if (groupBuy && draft.estimatedFee) {
    request.priceType = 'SPLIT';
    request.amount = Number(draft.estimatedFee);
  }
  return request;
}
