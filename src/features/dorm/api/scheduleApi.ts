// 생활관 일정 API. 서버 CalendarController(operationId: find).
import { apiClient, unwrap, type ApiEnvelope } from '@shared/api';

import type { ServerSchedule } from '../model/serverSchedule';

// GET /api/dormitory-schedules?from=&to= (날짜는 YYYY-MM-DD, to는 넣지 않음, 최대 366일). 기간과 겹치는 일정을 준다.
export async function findDormitorySchedules(from: string, to: string): Promise<ServerSchedule[]> {
  const response = await apiClient.get<ApiEnvelope<{ items?: ServerSchedule[] } | null>>('/api/dormitory-schedules', {
    params: { from, to },
  });
  return unwrap(response.data)?.items ?? [];
}
