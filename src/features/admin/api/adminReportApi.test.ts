import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { errorOf, setupAdminApiTest } from '@test/adminApiTest';
import { MSW_ADMIN_WITHDRAWN_USER_ID } from '@test/msw/fixtures/admin';
import { MSW_ADMIN_REPORT_COUNT, MSW_ADMIN_REPORT_ON_WITHDRAWN_ID } from '@test/msw/fixtures/adminOperations';
import { ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { ADMIN_REPORTS_PAGE_SIZE, findReport, findReports, reviewReport } from './adminReportApi';

const sent = setupAdminApiTest();

describe('findReports', () => {
  it('page·size를 쿼리로 보내고 최근 신고순 목록을 읽는다. hasNext는 쪽 수로 계산한다', async () => {
    const first = await findReports({}, 0);
    expect(sent.lines).toEqual([`GET /api/admin/reports?page=0&size=${ADMIN_REPORTS_PAGE_SIZE}`]);
    expect(first.reports).toHaveLength(ADMIN_REPORTS_PAGE_SIZE);
    expect(first).toMatchObject({ page: 0, totalElements: MSW_ADMIN_REPORT_COUNT, totalPages: 2, hasNext: true });
    expect(first.reports[0]!.createdAt > first.reports[1]!.createdAt).toBe(true);
    expect((await findReports({}, 1)).hasNext).toBe(false);
  });

  it('상태·신고한 곳·신고 대상으로 거른다', async () => {
    const pending = await findReports({ status: 'PENDING', sourceType: 'CHAT_MESSAGE' }, 0);
    expect(sent.lines[0]).toBe('GET /api/admin/reports?status=PENDING&sourceType=CHAT_MESSAGE&page=0&size=20');
    expect(pending.reports.length).toBeGreaterThan(0);
    expect(pending.reports.every((item) => item.status === 'PENDING' && item.sourceType === 'CHAT_MESSAGE')).toBe(true);

    const onWithdrawn = await findReports({ reportedUserId: MSW_ADMIN_WITHDRAWN_USER_ID }, 0);
    expect(onWithdrawn.reports.map((item) => item.reportId)).toEqual([MSW_ADMIN_REPORT_ON_WITHDRAWN_ID]);
    expect(onWithdrawn.reports[0]).toMatchObject({ reportedWithdrawn: true, reportedNickname: null });
  });

  it('모르는 상태·ID 없는 줄은 버리고, 빠진 값은 빈 값으로 읽는다', async () => {
    server.use(
      http.get('*/api/admin/reports', () =>
        ok({
          content: [{ reportId: 'r1', status: 'PENDING' }, { reportId: 'r2', status: 'LATER' }, { status: 'PENDING' }],
          page: 0,
          size: 20,
          totalElements: 3,
          totalPages: 1,
        }),
      ),
    );
    const page = await findReports({}, 0);
    expect(page.reports).toEqual([
      expect.objectContaining({ reportId: 'r1', reason: '', sourceId: null, reporterWithdrawn: false, adminNote: null }),
    ]);
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(findReports({}, 0))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});

describe('findReport', () => {
  it('상세를 읽고, 없는 신고는 404 REPORT_NOT_FOUND', async () => {
    expect(await findReport('msw-report-01')).toMatchObject({ reportId: 'msw-report-01', reporterId: 'msw-member-21' });
    expect(await errorOf(findReport('none'))).toMatchObject({ status: 404, code: 'REPORT_NOT_FOUND' });
  });
});

describe('reviewReport', () => {
  it('처리 상태와 메모를 보내고 처리된 신고를 받는다', async () => {
    const reviewed = await reviewReport('msw-report-05', 'ACTION_TAKEN', '  경고 조치  ');
    expect(sent.bodies).toEqual([{ status: 'ACTION_TAKEN', adminNote: '  경고 조치  ' }]);
    expect(reviewed).toMatchObject({ status: 'ACTION_TAKEN', adminNote: '경고 조치' });
    expect(reviewed.reviewedAt).not.toBeNull();
  });

  it('메모를 넘기지 않으면 status만 보낸다', async () => {
    await reviewReport('msw-report-05', 'DISMISSED');
    expect(sent.bodies).toEqual([{ status: 'DISMISSED' }]);
  });

  it('메모가 500자를 넘거나 없는 신고면 서버 오류를 그대로 준다', async () => {
    expect(await errorOf(reviewReport('msw-report-05', 'REVIEWED', 'a'.repeat(501)))).toMatchObject({ status: 400 });
    expect(await errorOf(reviewReport('none', 'REVIEWED'))).toMatchObject({ status: 404, code: 'REPORT_NOT_FOUND' });
  });
});
