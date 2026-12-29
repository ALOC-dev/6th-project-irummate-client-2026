import { describe, expect, it } from 'vitest';

import { seedOf } from '@shared/lib';

import { findMatchRoomId, formatMessageTime, formatRoomTime, toChatMessage, toChatRoomSummary, type ServerChatRoom } from './serverChat';

const now = new Date(2026, 10, 29, 15, 0);

describe('formatRoomTime', () => {
  it.each([
    ['2026-11-29T14:59:30', '방금'],
    ['2026-11-29T14:20:00', '40분 전'],
    ['2026-11-29T09:00:00', '6시간 전'],
    ['2026-11-28T23:00:00', '어제'],
    ['2026-11-25T10:00:00', '4일 전'],
    ['2026-11-10T10:00:00', '11월 10일'],
    [undefined, ''],
    ['잘못된 값', ''],
  ])('%s → %s', (value, expected) => {
    expect(formatRoomTime(value, now)).toBe(expected);
  });
});

describe('formatMessageTime', () => {
  it.each([
    ['2026-11-29T09:05:00', '09:05'],
    ['2026-11-29T21:40:59', '21:40'],
    [undefined, ''],
  ])('%s → %s', (value, expected) => {
    expect(formatMessageTime(value)).toBe(expected);
  });
});

describe('toChatRoomSummary', () => {
  it('매칭 방은 상대 이름과 사람 아바타를 쓰고, 최종 확정에 쓸 값을 남긴다', () => {
    expect(toChatRoomSummary({
      roomId: 1, type: 'MATCH', partnerId: 'abc', partnerName: '지아', lastMessage: '안녕', lastMessageTime: '2026-11-29T14:00:00', unreadCount: 2, status: 'OPEN',
      matchStatus: 'HEART_MATCHED', confirmedByMe: false, canConfirm: true,
    }, now)).toEqual({
      id: '1', name: '지아', category: 'match', subtitle: '매칭 성사', lastAt: '1시간 전', unread: 2, lastMessage: '안녕', closed: false, peerId: seedOf('abc'),
      partnerId: 'abc', matchStatus: 'HEART_MATCHED', confirmedByMe: false, canConfirm: true,
    });
  });

  it('매칭 값이 없으면(null 포함) 남기지 않는다', () => {
    const summary = toChatRoomSummary({
      roomId: 1, type: 'MATCH', partnerName: '지아', status: 'OPEN', confirmedByMe: null, canConfirm: null,
    } as unknown as ServerChatRoom, now);
    expect(summary).not.toHaveProperty('partnerId');
    expect(summary).not.toHaveProperty('matchStatus');
    expect(summary).not.toHaveProperty('confirmedByMe');
    expect(summary).not.toHaveProperty('canConfirm');
  });

  it.each([
    ['MEAL', 'utensils', '밥 매이트 · 3명 참여'],
    ['GROUP_BUY', 'dollar', '공동구매 매이트 · 3명 참여'],
    ['HOBBY', 'gamepad', '취미 매이트 · 3명 참여'],
  ] as const)('매이트 방(%s)은 모집 글 제목·아이콘·참여 인원을 쓴다', (category, icon, subtitle) => {
    const summary = toChatRoomSummary({
      roomId: 2, type: 'RECRUITMENT', status: 'CLOSED', recruitment: { recruitmentId: '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b', title: '학식', category, participantCount: 3 },
    }, now);
    expect(summary).toMatchObject({ name: '학식', category: 'mate', group: true, subtitle, closed: true, unread: 0, lastAt: '' });
    expect(summary.icon).toBe(icon);
  });
});

describe('findMatchRoomId', () => {
  const rooms: ServerChatRoom[] = [
    { roomId: 2, type: 'RECRUITMENT', partnerId: 'abc' },
    { roomId: 5, type: 'MATCH', partnerId: 'abc' },
    { roomId: 6, type: 'MATCH', partnerId: 'xyz' },
  ];

  it.each([
    ['abc', '5'],
    ['xyz', '6'],
    ['none', null],
    [null, null],
  ] as const)('상대 %s → 방 %s (매이트 방은 보지 않음)', (partnerId, expected) => {
    expect(findMatchRoomId(rooms, partnerId)).toBe(expected);
  });
});

describe('toChatMessage', () => {
  const message = { messageId: 7, senderId: 'me-hash', message: '안녕', createdAt: '2026-11-29T09:05:00', isRead: true };

  it.each([
    ['me-hash', 'me'],
    ['other-hash', 'other'],
    [null, 'other'],
  ] as const)('내 번호가 %s면 %s', (myUserId, sender) => {
    expect(toChatMessage(message, '1', myUserId).sender).toBe(sender);
  });

  it('번호·방·시각을 화면 모양으로 바꾸고, 남의 메시지에만 아바타 색 번호를 둔다', () => {
    expect(toChatMessage(message, '1', 'me-hash')).toEqual({ id: '7', roomId: '1', sender: 'me', text: '안녕', sentAt: '09:05' });
    expect(toChatMessage(message, '1', 'x').fromId).toBe(seedOf('me-hash'));
  });
});
