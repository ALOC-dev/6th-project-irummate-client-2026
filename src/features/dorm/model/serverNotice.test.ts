import { describe, expect, it } from 'vitest';

import { stripDormPrefix, toDormNotice } from './serverNotice';

const today = new Date(2026, 10, 17);
const notice = (publishedAt: string) => ({ id: 7, title: '공지', publishedAt, url: 'https://example.com/7' });

describe('toDormNotice', () => {
  it('서버 공지를 화면 모양으로 바꾼다', () => {
    expect(toDormNotice(notice('2026-11-03'), today)).toEqual({
      id: '7', title: '공지', postedAt: '11.03', url: 'https://example.com/7',
    });
  });

  it('해가 바뀌어도 최근 공지는 짧게, 오래된 공지만 연도를 붙인다', () => {
    expect(toDormNotice(notice('2026-12-28'), new Date(2027, 0, 2)).postedAt).toBe('12.28');
    expect(toDormNotice(notice('2025-12-31'), today).postedAt).toBe('2025.12.31');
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

describe('stripDormPrefix', () => {
  it.each([
    ['[생활관] 동계 잔류 신청 안내', '동계 잔류 신청 안내'],
    [' [ 생활관 ]  세탁기 점검', '세탁기 점검'],
    ['[RC] 2학기 RC프로그램 수강생 모집', '[RC] 2학기 RC프로그램 수강생 모집'],
    ['생활관 [생활관] 가운데 말머리', '생활관 [생활관] 가운데 말머리'],
    ['[생활관]', '[생활관]'],
  ])('%s → %s', (title, expected) => {
    expect(stripDormPrefix(title)).toBe(expected);
  });

  it('화면 모양으로 바꿀 때 말머리를 뗀다', () => {
    expect(toDormNotice({ ...notice('2026-11-03'), title: '[생활관] 공지' }, today).title).toBe('공지');
  });
});
