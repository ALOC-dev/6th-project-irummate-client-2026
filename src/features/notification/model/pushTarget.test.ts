import { describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';

import { isForCurrentChatRoom, pushTargetPath } from './pushTarget';

describe('pushTargetPath', () => {
  it.each<[string, { targetType?: string; targetId?: string }, string]>([
    ['채팅방', { targetType: 'CHAT_ROOM', targetId: '123' }, paths.chatRoom('123')],
    ['채팅방 번호 없음', { targetType: 'CHAT_ROOM' }, paths.chats],
    ['매칭', { targetType: 'MATCHING' }, paths.match],
    ['모집글', { targetType: 'RECRUITMENT', targetId: 'post-1' }, paths.matePost('post-1')],
    ['모집글 번호 없음', { targetType: 'RECRUITMENT', targetId: ' ' }, paths.mate],
    ['기숙사 인증 결과', { targetType: 'CERTIFICATION' }, paths.notifications],
    ['알림 목록', { targetType: 'NOTIFICATIONS' }, paths.notifications],
    ['모르는 종류', { targetType: 'SOMETHING', targetId: '1' }, paths.notifications],
    ['종류 없음', {}, paths.notifications],
  ])('%s', (_name, payload, expected) => {
    expect(pushTargetPath({ type: 'ANY', ...payload })).toBe(expected);
  });
});

describe('isForCurrentChatRoom', () => {
  it('보고 있는 채팅방의 알림만 true', () => {
    const payload = { type: 'CHAT_MESSAGE', targetType: 'CHAT_ROOM', targetId: '123' };
    expect(isForCurrentChatRoom(payload, paths.chatRoom('123'))).toBe(true);
    expect(isForCurrentChatRoom(payload, paths.chatRoom('456'))).toBe(false);
    expect(isForCurrentChatRoom({ type: 'MATCH', targetType: 'MATCHING' }, paths.match)).toBe(false);
  });
});
