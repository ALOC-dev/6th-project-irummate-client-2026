import { describe, expect, it } from 'vitest';

import { toCreateRequest, toMatePost, toServerDateTime, type ServerRecruitment } from './serverRecruitment';
import type { MatePostDraft } from './types';

const ID = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';

const base: ServerRecruitment = {
  recruitmentId: ID,
  title: '학식 같이',
  category: 'MEAL',
  status: 'OPEN',
  authorNickname: '민지',
  place: '로비',
  activityAt: '2026-11-30T18:00:00',
  deadlineAt: '2026-11-30T17:30:00',
  nowParticipants: 2,
  maxParticipants: 4,
  full: false,
  createdAt: '2026-11-29T10:00:00',
  participating: 'NONE',
  joinable: true,
  bookmarked: false,
};

describe('toMatePost', () => {
  it('서버 글을 화면 모양으로 바꾸고 본문은 비운다', () => {
    expect(toMatePost(base)).toEqual({
      recruitmentId: ID, category: 'MEAL', title: '학식 같이', content: '', status: 'OPEN', authorNickname: '민지',
      place: '로비', activityAt: '2026-11-30T18:00:00', deadlineAt: '2026-11-30T17:30:00', nowParticipants: 2,
      maxParticipants: 4, full: false, createdAt: '2026-11-29T10:00:00', participating: 'NONE', joinable: true, bookmarked: false,
    });
  });

  it('ID가 없는 글은 기본값으로 채우지 않고 오류로 본다', () => {
    expect(() => toMatePost({ ...base, recruitmentId: undefined })).toThrow();
  });

  it('작성자가 탈퇴한 글은 탈퇴 표시를 남기고 비어 온 닉네임은 빈 글자로 둔다', () => {
    const withdrawn = { ...base, authorNickname: undefined, authorWithdrawn: true };
    expect(toMatePost(withdrawn)).toMatchObject({ authorNickname: '', authorWithdrawn: true });
  });

  it('탈퇴 여부가 false거나 없으면 탈퇴 표시를 두지 않는다', () => {
    expect(toMatePost({ ...base, authorWithdrawn: false })).not.toHaveProperty('authorWithdrawn');
    expect(toMatePost(base)).not.toHaveProperty('authorWithdrawn');
  });

  it.each([
    ['MINE', 'MINE'],
    ['JOINED', 'JOINED'],
    ['LEFT', 'NONE'],
    ['REMOVED', 'NONE'],
    ['NONE', 'NONE'],
  ] as const)('참여 상태 %s → %s', (server, expected) => {
    expect(toMatePost({ ...base, participating: server }).participating).toBe(expected);
  });

  it.each([
    ['OPEN', 'OPEN'],
    ['CLOSED', 'CLOSED'],
    ['CANCELLED', 'CANCELLED'],
    ['ENDED', 'COMPLETED'],
  ] as const)('모집 상태 %s → %s', (server, expected) => {
    expect(toMatePost({ ...base, status: server }).status).toBe(expected);
  });

  it.each([
    ['SPLIT', 19200],
    ['FIXED', 5000],
  ] as const)('공동구매 금액(%s)은 서버 amount를 그대로 옮긴다', (priceType, amount) => {
    const post = toMatePost({ ...base, category: 'GROUP_BUY', priceType, amount, estimatedFee: 1 });
    expect(post).toMatchObject({ priceType, estimatedFee: amount });
  });
});

describe('toCreateRequest', () => {
  const draft: MatePostDraft = {
    category: 'MEAL',
    title: '  같이 산책해요 ',
    content: '서버에 보내지 않는 본문',
    place: ' 생활관 로비 ',
    activityAt: '2026-12-15T19:00',
    deadlineAt: '2026-12-15T18:00',
    maxParticipants: 3,
    estimatedFee: '',
  };

  it('본문·마감은 보내지 않고 제목·장소를 다듬어 보낸다', () => {
    expect(toCreateRequest(draft)).toEqual({
      category: 'MEAL', title: '같이 산책해요', place: '생활관 로비', activityAt: '2026-12-15T19:00:00', maxParticipants: 3,
    });
  });

  it('공동구매는 장소 없이 총액을 N빵(SPLIT)으로 보낸다', () => {
    expect(toCreateRequest({ ...draft, category: 'GROUP_BUY', estimatedFee: '24000' })).toEqual({
      category: 'GROUP_BUY', title: '같이 산책해요', activityAt: '2026-12-15T19:00:00', maxParticipants: 3,
      priceType: 'SPLIT', amount: 24000,
    });
  });

  it('공동구매가 아니면 금액을 보내지 않는다', () => {
    expect(toCreateRequest({ ...draft, estimatedFee: '5000' })).not.toHaveProperty('amount');
  });
});

describe('toServerDateTime', () => {
  it.each([
    ['2026-12-15T19:00', '2026-12-15T19:00:00'],
    ['2026-12-15T19:00:00', '2026-12-15T19:00:00'],
  ])('%s → %s', (value, expected) => {
    expect(toServerDateTime(value)).toBe(expected);
  });
});
