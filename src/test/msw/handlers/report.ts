import { http, type HttpHandler } from 'msw';

import { mswUserId } from '../fixtures/session';
import { MINUTE } from '../fixtures/serverTime';
import { fail, ok } from './envelope';

// report 핸들러. 서버 ReportService 규칙: 본인 신고 400, 같은 사람 10분 안 재신고 409, 1시간 10회 초과 429.
export interface MswReport {
  userId: string;
  sourceType: string;
  sourceId?: string;
  reason: string;
  at: number;
}

let reports: MswReport[] = [];

export function getMswReports(): readonly MswReport[] {
  return reports;
}

export function resetMswReports(): void {
  reports = [];
}

export const reportHandlers: HttpHandler[] = [
  http.post('*/api/users/:userId/reports', async ({ params, request }) => {
    const userId = String(params.userId);
    const body = (await request.json()) as Partial<MswReport>;
    const { sourceType, sourceId, reason } = body;
    if (!sourceType || !/^[A-Z0-9_]{1,30}$/.test(sourceType) || !reason?.trim() || reason.length > 2000 || (sourceId?.length ?? 0) > 64) {
      return fail(400, 'INVALID_INPUT', '입력값이 유효하지 않습니다.');
    }
    if (userId === mswUserId) return fail(400, 'SELF_REPORT_NOT_ALLOWED', '자기 자신을 신고할 수 없습니다.');
    const at = Date.now();
    if (reports.some((item) => item.userId === userId && at - item.at < 10 * MINUTE)) {
      return fail(409, 'DUPLICATE_REPORT', '동일한 사용자는 10분 이내에 다시 신고할 수 없습니다.');
    }
    if (reports.filter((item) => at - item.at < 60 * MINUTE).length >= 10) {
      return fail(429, 'REPORT_LIMIT_EXCEEDED', '신고는 1시간 동안 최대 10회까지 가능합니다.');
    }
    reports.push({ userId, sourceType, ...(sourceId ? { sourceId } : {}), reason, at });
    return ok(null, 201);
  }),
];
