// 매이트(모집 글) API. 경로와 함수 이름은 서버 Recruitment*Controller의 operationId에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import {
  toCreateRequest,
  toMatePost,
  type ServerBookmarkCursor,
  type ServerRecruitment,
  type ServerRecruitmentCursor,
  type ServerRecruitmentDetail,
} from '../model/serverRecruitment';
import type { MateCategory, MatePost, MatePostDraft, MateSort } from '../model/types';

export const MATE_PAGE_SIZE = 20;

/**
 * 다음 쪽 커서. 정렬마다 쓰는 시각이 다르다(최신순: 작성 시각, 마감 임박순: 마감 시각, 즐겨찾기: 저장 시각).
 * id는 서버가 준 값을 그대로 돌려보낸다. 모집 글 목록은 모집 글 UUID, 즐겨찾기 목록은 즐겨찾기 기록 번호(숫자)다.
 */
export interface MateCursor {
  at: string;
  id: string | number;
}

export interface MatePage {
  items: MatePost[];
  nextCursor: MateCursor | null;
}

interface ServerPage<C> {
  items?: ServerRecruitment[];
  hasNext?: boolean;
  nextCursor?: C | null;
}

function toPage<C>(page: ServerPage<C> | null, cursorOf: (cursor: C) => MateCursor | null): MatePage {
  const next = page?.hasNext && page.nextCursor ? cursorOf(page.nextCursor) : null;
  return { items: (page?.items ?? []).filter((item) => item.recruitmentId).map(toMatePost), nextCursor: next };
}

// GET /api/recruitments (operationId: getRecruitments). 마감 임박순은 24시간 안에 마감하는 모집 중인 글만 준다.
export async function getRecruitments(
  { category, sort }: { category: MateCategory | null; sort: MateSort },
  cursor: MateCursor | null,
): Promise<MatePage> {
  const closing = sort === 'closing';
  const response = await apiClient.get<ApiEnvelope<ServerPage<ServerRecruitmentCursor> | null>>(
    '/api/recruitments',
    {
      params: {
        sort: closing ? 'CLOSING_SOON' : 'LATEST',
        size: MATE_PAGE_SIZE,
        ...(category ? { category } : {}),
        ...(cursor ? { [closing ? 'cursorDeadlineAt' : 'cursorCreatedAt']: cursor.at, cursorId: cursor.id } : {}),
      },
    },
  );
  return toPage(unwrap(response.data), (next) => {
    const at = closing ? next.deadlineAt : next.createdAt;
    return at && next.id ? { at, id: next.id } : null;
  });
}

// GET /api/recruitments/bookmarks/me (operationId: getMyBookmarks). 저장한 순서(최근 저장 먼저).
export async function getMyBookmarks(cursor: MateCursor | null): Promise<MatePage> {
  const response = await apiClient.get<ApiEnvelope<ServerPage<ServerBookmarkCursor> | null>>(
    '/api/recruitments/bookmarks/me',
    { params: { size: MATE_PAGE_SIZE, ...(cursor ? { cursorBookmarkedAt: cursor.at, cursorId: cursor.id } : {}) } },
  );
  return toPage(unwrap(response.data), (next) => (next.bookmarkedAt && next.id ? { at: next.bookmarkedAt, id: next.id } : null));
}

// GET /api/recruitments/{recruitmentId} (operationId: getRecruitment). 알림에서 바로 들어온 글처럼 목록에 없는 글을 연다.
export async function getRecruitment(recruitmentId: string): Promise<MatePost> {
  const response = await apiClient.get<ApiEnvelope<ServerRecruitmentDetail>>(`/api/recruitments/${encodeURIComponent(recruitmentId)}`);
  return toMatePost(unwrap(response.data));
}

// POST /api/recruitments (operationId: createRecruitment). 작성자는 서버가 참여자로 넣고 단체 채팅방을 만든다.
export async function createRecruitment(draft: MatePostDraft): Promise<string | undefined> {
  const response = await apiClient.post<ApiEnvelope<{ recruitmentId?: string } | null>>('/api/recruitments', toCreateRequest(draft));
  return unwrap(response.data)?.recruitmentId;
}

// POST /api/recruitments/{recruitmentId}/participants (operationId: joinRecruitment)
export async function joinRecruitment(recruitmentId: string): Promise<void> {
  await apiClient.post(`/api/recruitments/${encodeURIComponent(recruitmentId)}/participants`);
}

// DELETE /api/recruitments/{recruitmentId}/participants/me (operationId: leaveRecruitment)
export async function leaveRecruitment(recruitmentId: string): Promise<void> {
  await apiClient.delete(`/api/recruitments/${encodeURIComponent(recruitmentId)}/participants/me`);
}

// PUT·DELETE /api/recruitments/{recruitmentId}/bookmark (operationId: addBookmark·removeBookmark)
export async function setBookmark(recruitmentId: string, bookmarked: boolean): Promise<void> {
  const url = `/api/recruitments/${encodeURIComponent(recruitmentId)}/bookmark`;
  if (bookmarked) await apiClient.put(url);
  else await apiClient.delete(url);
}
