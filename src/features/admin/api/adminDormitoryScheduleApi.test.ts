import { describe, expect, it } from 'vitest';

import { errorOf, setupAdminApiTest } from '@test/adminApiTest';
import { getMswAdminSchedules } from '@test/msw/handlers/adminSchedules';
import { setSessionScenario } from '@test/msw/scenarios/session';

import {
  createDormitorySchedule,
  deleteDormitorySchedule,
  findScheduleReviews,
  resolveScheduleReview,
  updateDormitorySchedule,
  type AdminDormitoryScheduleInput,
} from './adminDormitoryScheduleApi';

const sent = setupAdminApiTest();

const allDayInput: AdminDormitoryScheduleInput = {
  title: '1학기 입사일',
  category: 'MOVE_IN',
  allDay: true,
  startAt: '2027-02-27T00:00:00+09:00',
};

describe('createDormitorySchedule', () => {
  it('넘긴 값만 보내고 만든 일정을 읽는다. 종일 일정의 종료를 비우면 다음 날 자정', async () => {
    const created = await createDormitorySchedule(allDayInput);
    expect(sent.lines).toEqual(['POST /api/admin/dormitory-schedules']);
    expect(sent.bodies).toEqual([allDayInput]);
    expect(created).toMatchObject({
      title: '1학기 입사일',
      category: 'MOVE_IN',
      allDay: true,
      endAt: '2027-02-28T00:00:00+09:00',
      sourceType: 'MANUAL',
      audience: null,
      noticeUrl: null,
    });
    expect(getMswAdminSchedules().some((item) => item.id === created.id)).toBe(true);
  });

  it.each<[string, Partial<AdminDormitoryScheduleInput>]>([
    ['종일 일정이 자정이 아님', { startAt: '2027-02-27T09:00:00+09:00' }],
    ['종료가 시작보다 앞', { allDay: false, startAt: '2027-02-27T09:00:00+09:00', endAt: '2027-02-27T08:00:00+09:00' }],
    ['제목이 비어 있음', { title: '  ' }],
  ])('%s → 400 INVALID_INPUT', async (_name, change) => {
    expect(await errorOf(createDormitorySchedule({ ...allDayInput, ...change }))).toMatchObject({
      status: 400,
      code: 'INVALID_INPUT',
    });
  });
});

describe('updateDormitorySchedule', () => {
  it('바꿀 필드만 보내고, null은 값을 지운다', async () => {
    const updated = await updateDormitorySchedule(1, { title: '2학기 입사일(변경)', audience: null });
    expect(sent.lines).toEqual(['PATCH /api/admin/dormitory-schedules/1']);
    expect(sent.bodies).toEqual([{ title: '2학기 입사일(변경)', audience: null }]);
    expect(updated).toMatchObject({ id: 1, title: '2학기 입사일(변경)', audience: null, category: 'MOVE_IN' });
  });

  it('빈 수정은 보내지 않는다', async () => {
    await expect(updateDormitorySchedule(1, {})).rejects.toThrow('바꿀 일정 항목이 없습니다.');
    expect(sent.lines).toEqual([]);
  });

  it('없는 일정은 404 CALENDAR_EVENT_NOT_FOUND', async () => {
    expect(await errorOf(updateDormitorySchedule(999, { title: 'x' }))).toMatchObject({
      status: 404,
      code: 'CALENDAR_EVENT_NOT_FOUND',
    });
  });
});

describe('deleteDormitorySchedule', () => {
  it('지우고, 두 번째는 404', async () => {
    await deleteDormitorySchedule(2);
    expect(getMswAdminSchedules().some((item) => item.id === 2)).toBe(false);
    expect(await errorOf(deleteDormitorySchedule(2))).toMatchObject({ status: 404 });
  });
});

describe('일정 검토', () => {
  it('afterId를 보내고 검토 건을 읽는다', async () => {
    const reviews = await findScheduleReviews();
    expect(sent.lines).toEqual(['GET /api/admin/dormitory-schedules/extractions?afterId=0']);
    expect(reviews.map((item) => item.id)).toEqual([11, 12]);
    expect(reviews[0]).toMatchObject({ noticeId: 301, reason: 'NOTICE_CHANGED', bodyVersion: 2 });
    expect(Array.isArray(reviews[0]!.schedules)).toBe(true);
    expect((await findScheduleReviews(11)).map((item) => item.id)).toEqual([12]);
  });

  it('검토를 마친 건은 목록에서 빠지고, 없는 건은 404', async () => {
    await resolveScheduleReview(11);
    expect((await findScheduleReviews()).map((item) => item.id)).toEqual([12]);
    expect(await errorOf(resolveScheduleReview(99))).toMatchObject({ status: 404, code: 'CALENDAR_EXTRACTION_NOT_FOUND' });
  });

  it('관리자가 아니면 403', async () => {
    setSessionScenario({ session: 'certified' });
    expect(await errorOf(findScheduleReviews())).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
});
