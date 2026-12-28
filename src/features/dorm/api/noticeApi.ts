// 생활관 공지 API. 경로와 함수 이름은 서버 NoticeController의 operationId에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { ServerNotice } from '../model/serverNotice';

export const HOME_NOTICE_SIZE = 5;
export const NOTICE_PAGE_SIZE = 20;

export interface NoticePage {
  items: ServerNotice[];
  /** 다음 쪽 번호. 마지막 쪽이면 null */
  nextPage: number | null;
}

// GET /api/notices (operationId: findNotices). 게시일 최신순, 쪽 번호(page)는 0부터.
export async function findNotices(size = HOME_NOTICE_SIZE): Promise<ServerNotice[]> {
  const response = await apiClient.get<ApiEnvelope<{ content?: ServerNotice[] } | null>>('/api/notices', {
    params: { page: 0, size },
  });
  return unwrap(response.data)?.content ?? [];
}

// 전체 공지 한 쪽. 서버는 커서 대신 쪽 번호와 전체 쪽 수(totalPages)를 준다.
export async function findNoticePage(page: number): Promise<NoticePage> {
  const response = await apiClient.get<ApiEnvelope<{ content?: ServerNotice[]; totalPages?: number } | null>>('/api/notices', {
    params: { page, size: NOTICE_PAGE_SIZE },
  });
  const data = unwrap(response.data);
  return { items: data?.content ?? [], nextPage: page + 1 < (data?.totalPages ?? 0) ? page + 1 : null };
}
