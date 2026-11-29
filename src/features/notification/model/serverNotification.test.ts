import { describe, expect, it } from 'vitest';

import { paths } from '@app/router/paths';

import {
  toNotificationItem,
  toNotificationPreferences,
  toPushPreferencesPatch,
  type ServerNotificationItem,
} from './serverNotification';

const base: ServerNotificationItem = {
  id: 3,
  category: 'MATCHING',
  type: 'MATCH_REQUESTED',
  title: '제목',
  body: '본문',
  targetType: 'NOTIFICATIONS',
  targetId: null,
  createdAt: '2026-11-29T10:00:00',
  readAt: null,
};

describe('toNotificationItem', () => {
  it.each([
    ['MATCHING', 'matching'],
    ['MATE', 'mate'],
    ['RECRUITMENT', 'mate'],
    ['DORM_NOTICE', 'dorm'],
    ['ADMIN_NOTICE', 'dorm'],
    ['CERTIFICATION', 'dorm'],
  ] as const)('서버 분류 %s → 화면 분류 %s', (category, expected) => {
    expect(toNotificationItem({ ...base, category })?.category).toBe(expected);
  });

  it('채팅 알림은 목록에 두지 않는다', () => {
    expect(toNotificationItem({ ...base, category: 'CHAT' })).toBeNull();
  });

  it('번호는 글자로, 읽은 시각이 있으면 읽음으로 바꾼다', () => {
    expect(toNotificationItem(base)).toMatchObject({ id: '3', read: false, createdAt: '2026-11-29T10:00:00' });
    expect(toNotificationItem({ ...base, readAt: '2026-11-29T11:00:00' })?.read).toBe(true);
  });

  it.each([
    ['USER', '7', { label: '프로필 보기', to: paths.mateProfile('7') }],
    ['RECRUITMENT', '101', { label: '모집 글 보기', to: paths.matePost('101') }],
    ['CHAT_ROOM', '12', { label: '채팅방 열기', to: paths.chatRoom('12') }],
    ['NOTIFICATIONS', null, undefined],
    ['USER', null, undefined],
    ['UNKNOWN', '1', undefined],
  ] as const)('대상 %s(%s) → 이동 버튼', (targetType, targetId, expected) => {
    expect(toNotificationItem({ ...base, targetType, targetId })?.action).toEqual(expected);
  });
});

describe('푸시 설정 대응', () => {
  const local = { marketing: true, nightMarketing: false };

  it('서버 값이 비어 있으면 서버 기본값(일시 중단만 꺼짐)으로 본다', () => {
    expect(toNotificationPreferences({}, local)).toEqual({
      paused: false, chat: true, matching: true, mate: true, dorm: true, marketing: true, nightMarketing: false,
    });
  });

  it.each([
    [{ mate: false, recruitment: true }, false],
    [{ mate: true, recruitment: false }, false],
    [{ mate: true, recruitment: true }, true],
  ])('매이트는 서버의 매이트·모집이 모두 켜져야 켜짐 %o', (server, expected) => {
    expect(toNotificationPreferences(server, local).mate).toBe(expected);
  });

  it.each([
    ['paused', true, { paused: true }],
    ['chat', false, { chat: false }],
    ['matching', false, { matching: false }],
    ['mate', false, { mate: false, recruitment: false }],
    ['dorm', false, { dormNotice: false }],
    ['marketing', false, null],
    ['nightMarketing', true, null],
  ] as const)('%s=%s → 서버 변경 요청', (key, value, expected) => {
    expect(toPushPreferencesPatch(key, value)).toEqual(expected);
  });
});
