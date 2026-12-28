import { apiClient } from '@shared/api';

import type { ReportRequest } from '../model/report';

// POST /api/users/{userId}/reports (operationId: report). 신고자는 서버가 토큰에서 읽는다.
export async function reportUser(userId: string, request: ReportRequest): Promise<void> {
  await apiClient.post(`/api/users/${encodeURIComponent(userId)}/reports`, request);
}
