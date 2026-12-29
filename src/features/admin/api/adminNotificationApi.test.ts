import { describe, expect, it } from 'vitest';

import { errorOf, setupAdminApiTest } from '@test/adminApiTest';
import { getMswAnnouncements } from '@test/msw/handlers/adminOperations';
import { setSessionScenario } from '@test/msw/scenarios/session';

import { ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS, publishAnnouncement, type AdminAnnouncementInput } from './adminNotificationApi';

const sent = setupAdminApiTest();

const REQUEST_ID = '6f1c2a34-0b7d-4e59-9a1e-2c3d4e5f6a7b';
const toAll: AdminAnnouncementInput = {
  requestId: REQUEST_ID,
  target: { audience: 'ALL' },
  title: '점검 안내',
  body: '오늘 밤 12시부터 30분 동안 점검해요.',
};

describe('publishAnnouncement', () => {
  it('전체 발송은 수신자 없이 보내고 접수된 requestId를 받는다', async () => {
    expect(await publishAnnouncement(toAll)).toBe(REQUEST_ID);
    expect(sent.lines).toEqual(['POST /api/admin/notifications']);
    expect(sent.bodies).toEqual([{ requestId: REQUEST_ID, audience: 'ALL', title: toAll.title, body: toAll.body }]);
  });

  it('고른 사용자 발송은 recipientIds를 보낸다', async () => {
    await publishAnnouncement({ ...toAll, target: { audience: 'SELECTED', recipientIds: ['msw-member-10', 'msw-member-11'] } });
    expect(sent.bodies[0]).toMatchObject({ audience: 'SELECTED', recipientIds: ['msw-member-10', 'msw-member-11'] });
  });

  it('같은 requestId로 다시 보내도 한 번만 접수된다(재시도)', async () => {
    await publishAnnouncement(toAll);
    await publishAnnouncement(toAll);
    expect(getMswAnnouncements()).toHaveLength(1);
  });

  it('고른 사용자가 0명이거나 1000명을 넘으면 보내지 않는다', async () => {
    const none = { ...toAll, target: { audience: 'SELECTED' as const, recipientIds: [] } };
    const tooMany = {
      ...toAll,
      target: {
        audience: 'SELECTED' as const,
        recipientIds: Array.from({ length: ADMIN_ANNOUNCEMENT_MAX_RECIPIENTS + 1 }, (_, i) => `u${i}`),
      },
    };
    await expect(publishAnnouncement(none)).rejects.toThrow('1~1000명');
    await expect(publishAnnouncement(tooMany)).rejects.toThrow('1~1000명');
    expect(sent.lines).toEqual([]);
  });

  it('제목이 100자를 넘거나 requestId가 UUID가 아니면 400', async () => {
    expect(await errorOf(publishAnnouncement({ ...toAll, title: 'a'.repeat(101) }))).toMatchObject({ status: 400 });
    expect(await errorOf(publishAnnouncement({ ...toAll, requestId: 'not-uuid' }))).toMatchObject({ status: 400 });
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(publishAnnouncement(toAll))).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});
