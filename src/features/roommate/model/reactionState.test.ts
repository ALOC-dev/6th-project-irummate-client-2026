import { describe, expect, it } from 'vitest';

import {
  CLOSED_NOTICE,
  MATCH_CARD_STATUSES,
  REJECTED_BY_OTHER_NOTICE,
  toReactionView,
  UNKNOWN_NOTICE,
} from './reactionState';

describe('toReactionView', () => {
  it.each([
    // 상태, 관계, 숨김, 내가 좋아함, 나를 좋아함, 주 버튼, 거절 버튼, 거절 버튼 꺼짐, 안내
    ['RECOMMENDED', 'none', false, false, false, 'heart', 'exclude', false, null],
    ['HEART_SENT', 'sent', false, true, false, 'heartSent', 'exclude', false, null],
    ['HEART_RECEIVED', 'received', false, false, true, 'heartAndMatch', 'exclude', false, null],
    ['HEART_MATCHED', 'matched', false, true, true, 'startChat', 'decline', false, null],
    ['CONFIRM_PENDING', 'matched', false, true, true, 'startChat', 'decline', false, null],
    ['FINAL_CONFIRMED', 'confirmed', false, true, true, 'startChat', 'decline', true, null],
    ['REJECTED_BY_ME', 'none', true, false, false, 'none', null, false, null],
    ['REJECTED_BY_OTHER', 'closed', false, false, false, 'none', null, false, REJECTED_BY_OTHER_NOTICE],
    ['CLOSED', 'closed', false, false, false, 'none', null, false, CLOSED_NOTICE],
    ['SOMETHING_NEW', 'unknown', false, false, false, 'none', null, false, UNKNOWN_NOTICE],
    ['', 'unknown', false, false, false, 'none', null, false, UNKNOWN_NOTICE],
  ])('%s', (status, relation, hidden, likedByMe, likedMe, primary, reject, rejectDisabled, notice) => {
    expect(toReactionView(status)).toEqual({ relation, hidden, likedByMe, likedMe, primary, reject, rejectDisabled, notice });
  });

  it('서버 상태 9가지를 모두 다룬다', () => {
    expect(MATCH_CARD_STATUSES).toHaveLength(9);
    for (const status of MATCH_CARD_STATUSES) expect(toReactionView(status).relation).not.toBe('unknown');
  });
});
