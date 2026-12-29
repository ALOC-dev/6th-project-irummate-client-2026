import { describe, expect, it } from 'vitest';

import { errorOf, setupAdminApiTest } from '@test/adminApiTest';
import { MSW_ADMIN_MISSING_RECRUITMENT_ID } from '@test/msw/fixtures/adminOperations';
import { mockRecruitmentId } from '@test/msw/fixtures/recruitmentId';
import { getMswHiddenRecruitmentIds } from '@test/msw/handlers/adminOperations';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { findReports } from './adminReportApi';
import { hideRecruitment } from './adminRecruitmentApi';

const sent = setupAdminApiTest();

describe('hideRecruitment', () => {
  it('모집글 신고의 sourceId로 그 글을 숨긴다', async () => {
    const { reports } = await findReports({ sourceType: 'RECRUITMENT' }, 0);
    const sourceId = reports[0]!.sourceId!;
    sent.lines.length = 0;
    await hideRecruitment(sourceId);
    expect(sent.lines).toEqual([`PATCH /api/admin/recruitments/${sourceId}/hide`]);
    expect(getMswHiddenRecruitmentIds().has(sourceId)).toBe(true);
  });

  it('이미 숨긴 글을 다시 숨겨도 성공한다', async () => {
    await hideRecruitment(mockRecruitmentId(1));
    expect(await errorOf(hideRecruitment(mockRecruitmentId(1)))).toBe('no-error');
  });

  it('없는 글은 404 RECRUITMENT_NOT_FOUND, UUID가 아니면 400', async () => {
    expect(await errorOf(hideRecruitment(MSW_ADMIN_MISSING_RECRUITMENT_ID))).toMatchObject({
      status: 404,
      code: 'RECRUITMENT_NOT_FOUND',
    });
    expect(await errorOf(hideRecruitment('msw-source-01'))).toMatchObject({ status: 400 });
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(hideRecruitment(mockRecruitmentId(1)))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});
