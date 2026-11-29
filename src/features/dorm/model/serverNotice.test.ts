import { describe, expect, it } from 'vitest';

import { NOTICE_SOURCE, toDormNotice } from './serverNotice';

const today = new Date(2026, 10, 17);
const notice = (publishedAt: string) => ({ id: 7, title: '공지', publishedAt, url: 'https://example.com/7' });

describe('toDormNotice', () => {
  it('서버 공지를 화면 모양으로 바꾼다', () => {
    expect(toDormNotice(notice('2026-11-03'), today)).toEqual({
      id: '7', title: '공지', source: NOTICE_SOURCE, postedAt: '11.03', url: 'https://example.com/7',
    });
  });

  it.each([
    ['2026-11-17', true],
    ['2026-11-15', true],
    ['2026-11-14', false],
    ['2026-11-18', false],
  ])('게시일 %s → 새 공지 %s', (publishedAt, isNew) => {
    expect(Boolean(toDormNotice(notice(publishedAt), today).isNew)).toBe(isNew);
  });
});
