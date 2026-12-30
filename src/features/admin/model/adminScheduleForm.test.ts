import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import type { AdminDormitorySchedule } from '../api/adminDormitoryScheduleApi';
import {
  EMPTY_SCHEDULE_DRAFT,
  draftFromSchedule,
  scheduleDeleteFailureMessage,
  scheduleDraftErrors,
  scheduleInputFromDraft,
  schedulePatchFrom,
  scheduleSaveFailureMessage,
  withAllDay,
  type ScheduleDraft,
} from './adminScheduleForm';

const schedule = (over: Partial<AdminDormitorySchedule> = {}): AdminDormitorySchedule => ({
  id: 8,
  title: '열람실 24시간 개방',
  category: 'OTHER',
  audience: null,
  description: '중간고사 기간',
  allDay: true,
  startAt: '2026-10-20T00:00:00+09:00',
  endAt: '2026-10-25T00:00:00+09:00',
  sourceType: 'MANUAL',
  noticeId: null,
  noticeUrl: null,
  ...over,
});

const draft = (over: Partial<ScheduleDraft> = {}): ScheduleDraft => ({
  ...EMPTY_SCHEDULE_DRAFT,
  title: '정기 호실 점검',
  category: 'OTHER',
  start: '2026-10-13',
  ...over,
});

describe('draftFromSchedule', () => {
  it.each<[string, Partial<AdminDormitorySchedule>, Partial<ScheduleDraft>]>([
    ['종일 여러 날은 마지막 날(그날 포함)', {}, { allDay: true, start: '2026-10-20', end: '2026-10-24' }],
    ['종일 하루는 마지막 날을 비운다', { endAt: '2026-10-21T00:00:00+09:00' }, { start: '2026-10-20', end: '' }],
    [
      '시간 지정은 한국 시간 분 단위',
      { allDay: false, startAt: '2026-10-13T01:00:00Z', endAt: '2026-10-13T08:00:00Z' },
      { allDay: false, start: '2026-10-13T10:00', end: '2026-10-13T17:00' },
    ],
    ['끝 없는 시간 일정', { allDay: false, startAt: '2026-10-08T14:00:00+09:00', endAt: null }, { end: '' }],
  ])('%s', (_name, over, expected) => {
    expect(draftFromSchedule(schedule(over))).toMatchObject(expected);
  });
});

describe('withAllDay', () => {
  it('시간 지정으로 바꾸면 날짜는 0시로 남기고 종료는 비운다', () => {
    expect(withAllDay(draft({ end: '2026-10-14' }), false)).toMatchObject({ allDay: false, start: '2026-10-13T00:00', end: '' });
  });
  it('종일로 바꾸면 날짜만 남긴다. 같은 날 종료는 비운다', () => {
    const timed = draft({ allDay: false, start: '2026-10-13T10:00', end: '2026-10-13T17:00' });
    expect(withAllDay(timed, true)).toMatchObject({ allDay: true, start: '2026-10-13', end: '' });
  });
});

describe('scheduleDraftErrors', () => {
  it.each<[string, Partial<ScheduleDraft>, Record<string, string>]>([
    ['문제 없음', {}, {}],
    ['빈 값', { title: '  ', category: null, start: '' }, { title: '제목을 입력해 주세요', category: '종류를 골라 주세요', start: '시작일을 정해 주세요' }],
    ['시간 지정 시작 없음', { allDay: false, start: '' }, { start: '시작 시각을 정해 주세요' }],
    ['종일 마지막 날이 앞', { end: '2026-10-12' }, { end: '마지막 날은 시작일과 같거나 뒤여야 해요' }],
    ['종일 마지막 날이 같은 날은 통과', { end: '2026-10-13' }, {}],
    [
      '시간 지정 종료가 같음',
      { allDay: false, start: '2026-10-13T10:00', end: '2026-10-13T10:00' },
      { end: '종료 시각은 시작 시각보다 뒤여야 해요' },
    ],
    ['형식이 틀림', { start: '2026-10-13T10:00' }, { start: '날짜 형식을 확인해 주세요' }],
    ['제목 201자', { title: '가'.repeat(201) }, { title: '제목은 200자까지 쓸 수 있어요' }],
  ])('%s', (_name, over, expected) => {
    expect(scheduleDraftErrors(draft(over))).toEqual(expected);
  });
});

describe('scheduleInputFromDraft', () => {
  it('종일: 마지막 날 다음 날 0시로 보낸다. 비우면 시작 다음 날', () => {
    expect(scheduleInputFromDraft(draft({ end: '2026-10-14' }))).toEqual({
      title: '정기 호실 점검',
      category: 'OTHER',
      allDay: true,
      startAt: '2026-10-13T00:00:00+09:00',
      endAt: '2026-10-15T00:00:00+09:00',
    });
    expect(scheduleInputFromDraft(draft()).endAt).toBe('2026-10-14T00:00:00+09:00');
  });

  it('시간 지정: +09:00을 붙이고, 종료가 없으면 빼고, 선택 항목은 다듬어 넣는다', () => {
    const input = scheduleInputFromDraft(draft({ allDay: false, start: '2026-10-13T10:00', audience: ' 전 호실 ', description: '  ' }));
    expect(input).toEqual({
      title: '정기 호실 점검',
      category: 'OTHER',
      allDay: false,
      startAt: '2026-10-13T10:00:00+09:00',
      audience: '전 호실',
    });
  });
});

describe('schedulePatchFrom', () => {
  it('그대로 열어 저장하면 바뀐 게 없다(시간대 표기가 달라도 같은 순간이면 같다)', () => {
    const original = schedule({ startAt: '2026-10-19T15:00:00Z' });
    expect(schedulePatchFrom(original, scheduleInputFromDraft(draftFromSchedule(original)))).toEqual({});
  });

  it('바뀐 항목만 보내고, 비운 선택 항목은 null로 지운다', () => {
    const original = schedule();
    const next = draftFromSchedule(original);
    const input = scheduleInputFromDraft({ ...next, title: '열람실 개방', description: '', end: '2026-10-26' });
    expect(schedulePatchFrom(original, input)).toEqual({
      title: '열람실 개방',
      description: null,
      endAt: '2026-10-27T00:00:00+09:00',
    });
  });

  it('시간 지정으로 바꾸고 종료를 비우면 종료를 지운다', () => {
    const original = schedule();
    const input = scheduleInputFromDraft(withAllDay(draftFromSchedule(original), false));
    expect(schedulePatchFrom(original, input)).toEqual({ allDay: false, endAt: null });
  });
});

describe('실패 안내', () => {
  it.each([
    [new AppError({ kind: 'validation', status: 400, code: 'INVALID_INPUT' }), '입력한 내용을 다시 확인해 주세요'],
    [new AppError({ kind: 'server', status: 404, code: 'CALENDAR_EVENT_NOT_FOUND' }), '이미 지워진 일정이에요. 목록을 새로 불러와 주세요'],
    [new Error('network'), '저장하지 못했어요. 잠시 후 다시 시도해 주세요'],
  ])('저장 %#', (error, expected) => {
    expect(scheduleSaveFailureMessage(error)).toBe(expected);
  });

  it('삭제', () => {
    expect(scheduleDeleteFailureMessage(new AppError({ kind: 'server', status: 404, code: 'CALENDAR_EVENT_NOT_FOUND' }))).toBe(
      '이미 지워진 일정이에요',
    );
    expect(scheduleDeleteFailureMessage(new Error('x'))).toBe('지우지 못했어요. 잠시 후 다시 시도해 주세요');
  });
});
