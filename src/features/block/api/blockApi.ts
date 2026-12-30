import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { ServerBlockedUser } from '../model/block';

const PAGE_SIZE = 100;

// POST /api/users/{userId}/block (operationId: block). 이미 차단한 사람이어도 성공한다.
export async function blockUser(userId: string): Promise<void> {
  await apiClient.post(`/api/users/${encodeURIComponent(userId)}/block`);
}

// DELETE /api/users/{userId}/block (operationId: unblock)
export async function unblockUser(userId: string): Promise<void> {
  await apiClient.delete(`/api/users/${encodeURIComponent(userId)}/block`);
}

// GET /api/users/blocks (operationId: findMyBlocks). 채팅에서 차단한 사람을 가려내야 해 모든 쪽을 받는다.
export async function getBlockedUsers(): Promise<ServerBlockedUser[]> {
  const users: ServerBlockedUser[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const response = await apiClient.get<ApiEnvelope<{ content?: ServerBlockedUser[]; totalPages?: number } | null>>(
      '/api/users/blocks',
      { params: { page, size: PAGE_SIZE } },
    );
    const data = unwrap(response.data);
    users.push(...(data?.content ?? []));
    totalPages = data?.totalPages ?? 0;
    page += 1;
  }
  return users;
}
