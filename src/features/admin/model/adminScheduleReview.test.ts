import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import {
  resolveReviewFailureMessage,
  scheduleReviewRawText,
  scheduleReviewReasonLabel,
  scheduleReviewRows,
} from './adminScheduleReview';

describe('scheduleReviewReasonLabel', () => {
  it.each([
    ['NOTICE_CHANGED', '공지 내용이 바뀌었어요'],
    ['AMBIGUOUS_EVENT', '일정 정보가 분명하지 않아요'],
    ['POSSIBLE_DUPLICATE', '이미 등록한 일정과 겹칠 수 있어요'],
    ['NEW_REASON', 'NEW_REASON'],
    ['', '확인이 필요해요'],
  ])('%s → %s', (reason, expected) => {
    expect(scheduleReviewReasonLabel(reason)).toBe(expected);
  });
});

describe('scheduleReviewRows', () => {
  it('서버 후보 모양이면 줄로 바꾼다(날짜·시각은 받은 그대로 잇는다)', () => {
    const rows = scheduleReviewRows([
      {
        title: '1학기 입사일',
        category: 'MOVE_IN',
        audience: '1학기 입사생',
        startDate: '2027-02-27',
        startTime: '09:00',
        endDate: null,
        endTime: null,
        evidence: '입사일: 2027. 2. 27.(토)',
        reviewReason: '기존 일정과 중복되는지 확인해주세요.',
      },
      { title: '동계 잔류', category: 'UNKNOWN_KIND', startDate: '2026-12-22', endDate: '2027-02-20', evidence: '' },
      { title: '날짜 모름' },
    ]);
    expect(rows).toEqual([
      {
        title: '1학기 입사일',
        category: '입사',
        when: '2027-02-27 09:00',
        audience: '1학기 입사생',
        evidence: '입사일: 2027. 2. 27.(토)',
        note: '기존 일정과 중복되는지 확인해주세요.',
      },
      { title: '동계 잔류', category: 'UNKNOWN_KIND', when: '2026-12-22 ~ 2027-02-20', audience: null, evidence: null, note: null },
      { title: '날짜 모름', category: null, when: '날짜 없음', audience: null, evidence: null, note: null },
    ]);
  });

  it.each([
    ['배열이 아님', { title: 'x' }],
    ['제목 없는 항목이 섞임', [{ title: '입사' }, { startDate: '2027-02-27' }]],
    ['글자 항목', ['입사일 2/27']],
  ])('일정 모양이 아니면 null: %s', (_name, value) => {
    expect(scheduleReviewRows(value)).toBeNull();
  });

  it('빈 배열은 빈 줄 목록', () => {
    expect(scheduleReviewRows([])).toEqual([]);
  });
});

describe('scheduleReviewRawText', () => {
  it.each([
    [null, '추출 결과가 없어요'],
    ['원문', '원문'],
    [{ a: 1 }, '{\n  "a": 1\n}'],
  ])('%j', (value, expected) => {
    expect(scheduleReviewRawText(value)).toBe(expected);
  });
});

describe('resolveReviewFailureMessage', () => {
  it('없는 건(404)과 그 밖의 실패', () => {
    expect(resolveReviewFailureMessage(new AppError({ kind: 'server', status: 404 }))).toBe(
      '찾을 수 없는 검토 건이에요. 목록을 새로 불러와 주세요',
    );
    expect(resolveReviewFailureMessage(new Error('x'))).toBe('검토 완료로 바꾸지 못했어요. 잠시 후 다시 시도해 주세요');
  });
});
