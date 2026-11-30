// 생활관 공지 API. 경로와 함수 이름은 서버 NoticeController의 operationId에 맞춘다.
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { ServerNotice } from '../model/serverNotice';

export const HOME_NOTICE_SIZE = 5;

// GET /api/notices (operationId: findNotices). 게시일 최신순, 쪽 번호(page)는 0부터.
export async function findNotices(size = HOME_NOTICE_SIZE): Promise<ServerNotice[]> {
  const response = await apiClient.get<ApiEnvelope<{ content?: ServerNotice[] } | null>>('/api/notices', {
    params: { page: 0, size },
  });
  return unwrap(response.data)?.content ?? [];
}
