import { afterEach, describe, expect, it } from 'vitest';

import { preservedIndex } from './preservedIndex';
import { revealedCards } from './revealedCards';

afterEach(() => {
  window.localStorage.clear();
});

describe('revealedCards', () => {
  it('오늘 공개한 카드를 사용자별로 기억한다', () => {
    revealedCards.reveal('me', '2026-12-02', 'a');
    revealedCards.reveal('me', '2026-12-02', 'b');
    expect([...revealedCards.read('me', '2026-12-02')]).toEqual(['a', 'b']);
    expect(revealedCards.read('other', '2026-12-02').size).toBe(0);
  });

  it('날짜가 바뀌면 지난 기록은 버린다', () => {
    revealedCards.reveal('me', '2026-12-01', 'a');
    expect(revealedCards.read('me', '2026-12-02').size).toBe(0);
    expect([...revealedCards.reveal('me', '2026-12-02', 'b')]).toEqual(['b']);
  });

  it('깨진 기록은 없는 것으로 본다', () => {
    window.localStorage.setItem('irummate.revealedCards.me', '{bad json');
    expect(revealedCards.read('me', '2026-12-02').size).toBe(0);
    window.localStorage.setItem('irummate.revealedCards.me', JSON.stringify({ date: '2026-12-02', ids: ['a', 3] }));
    expect([...revealedCards.read('me', '2026-12-02')]).toEqual(['a']);
  });

  it('지우면 비어 있다', () => {
    revealedCards.reveal('me', '2026-12-02', 'a');
    revealedCards.clear('me');
    expect(revealedCards.read('me', '2026-12-02').size).toBe(0);
  });
});

describe('preservedIndex (1학기 이식)', () => {
  const people = [{ userId: 'a' }, { userId: 'b' }, { userId: 'c' }];

  it.each([
    ['보던 사람이 있으면 그 자리', people, 'c', 0, 2],
    ['보던 사람이 빠지면 같은 자리', people, 'z', 1, 1],
    ['같은 자리가 끝을 넘으면 마지막', people, 'z', 5, 2],
    ['보던 사람이 없으면 같은 자리', people, null, 1, 1],
    ['음수 자리는 처음', people, null, -1, 0],
    ['빈 목록', [], 'a', 3, 0],
  ] as const)('%s', (_, list, active, fallback, expected) => {
    expect(preservedIndex(list, active, fallback)).toBe(expected);
  });
});
