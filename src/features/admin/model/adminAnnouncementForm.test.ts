import { describe, expect, it } from 'vitest';

import { AppError } from '@shared/api';

import {
  announcementErrors,
  announcementRequestKey,
  announcementTargetLabel,
  newAnnouncementRequestId,
  publishFailureMessage,
  trimAnnouncementDraft,
  type AnnouncementDraft,
} from './adminAnnouncementForm';

const draft: AnnouncementDraft = { title: '점검 안내', body: '오늘 밤 점검이 있어요.', target: { audience: 'ALL' } };
const selected = (count: number): AnnouncementDraft => ({
  ...draft,
  target: { audience: 'SELECTED', recipientIds: Array.from({ length: count }, (_, i) => `u${i}`) },
});

describe('announcementErrors', () => {
  it('올바른 입력은 오류가 없다', () => {
    expect(announcementErrors(draft)).toEqual({});
    expect(announcementErrors({ ...draft, title: 'a'.repeat(100), body: 'a'.repeat(500) })).toEqual({});
    expect(announcementErrors(selected(1))).toEqual({});
    expect(announcementErrors(selected(1000))).toEqual({});
  });

  it.each([
    [{ ...draft, title: '  ' }, 'title', '제목을 적어 주세요'],
    [{ ...draft, title: 'a'.repeat(101) }, 'title', '제목은 100자까지 적을 수 있어요'],
    [{ ...draft, body: '\n' }, 'body', '내용을 적어 주세요'],
    [{ ...draft, body: 'a'.repeat(501) }, 'body', '내용은 500자까지 적을 수 있어요'],
    [selected(0), 'recipients', '받을 사용자를 골라 주세요'],
    [selected(1001), 'recipients', '한 번에 1,000명까지 보낼 수 있어요'],
  ] as const)('%#: %s', (input, field, expected) => {
    expect(announcementErrors(input)[field]).toBe(expected);
  });
});

describe('announcementRequestKey', () => {
  it('앞뒤 공백과 수신자 순서가 달라도 같은 내용이면 같은 키', () => {
    const a: AnnouncementDraft = { ...draft, target: { audience: 'SELECTED', recipientIds: ['b', 'a'] } };
    const b: AnnouncementDraft = { ...draft, title: ' 점검 안내 ', target: { audience: 'SELECTED', recipientIds: ['a', 'b'] } };
    expect(announcementRequestKey(a)).toBe(announcementRequestKey(b));
  });

  it.each([
    ['제목', { ...draft, title: '다른 제목' }],
    ['내용', { ...draft, body: '다른 내용' }],
    ['대상', selected(1)],
  ])('%s이 바뀌면 다른 키', (_, changed) => {
    expect(announcementRequestKey(changed)).not.toBe(announcementRequestKey(draft));
  });
});

describe('newAnnouncementRequestId', () => {
  it('UUID v4 모양이고 부를 때마다 다르다', () => {
    const id = newAnnouncementRequestId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newAnnouncementRequestId()).not.toBe(id);
  });
});

describe('표시 문구', () => {
  it('앞뒤 공백을 지운다', () => {
    expect(trimAnnouncementDraft({ ...draft, title: ' 제목 ', body: ' 내용\n' })).toMatchObject({ title: '제목', body: '내용' });
  });

  it.each([
    [draft, '가입한 사용자 모두'],
    [selected(1200), '고른 사용자 1,200명'],
  ])('받는 사람 %#', (input, expected) => {
    expect(announcementTargetLabel(input.target)).toBe(expected);
  });

  it.each([
    [new AppError({ kind: 'validation', status: 400 }), '입력 내용을 다시 확인해 주세요'],
    [new AppError({ kind: 'server', status: 500 }), '보내지 못했어요. 다시 보내도 두 번 나가지 않아요'],
    [new AppError({ kind: 'network' }), '보내지 못했어요. 다시 보내도 두 번 나가지 않아요'],
  ])('발송 실패 %#', (error, expected) => {
    expect(publishFailureMessage(error)).toBe(expected);
  });
});
