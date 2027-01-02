import { describe, expect, it } from 'vitest';

import { displayScore, importantMatch, scoreLabel } from './compatibility';

describe('displayScore', () => {
  it.each([
    [91.5, 92],
    [89.4, 89],
    [102, 100],
    [-3, 0],
    [null, null],
    [Number.NaN, null],
  ])('%s → %s', (input, expected) => {
    expect(displayScore(input)).toBe(expected);
  });
});

describe('scoreLabel', () => {
  it.each([
    [100, '찰떡궁합'],
    [90, '찰떡궁합'],
    [89, '잘 맞아요'],
    [60, '잘 맞아요'],
    [59, '궁금해요'],
    [0, '궁금해요'],
  ])('%s → %s', (score, label) => {
    expect(scoreLabel(score)).toBe(label);
  });
});

describe('importantMatch', () => {
  const preferred = [
    { field: 'BEDTIME', value: 3 },
    { field: 'SNORING', value: 1 },
    { field: 'CALL_IN_ROOM', value: 2 },
  ] as const;

  it('상대가 고른 항목마다 내 값과 정확히 같으면 일치', () => {
    const result = importantMatch(preferred, { BEDTIME: 3, SNORING: 2, CALL_IN_ROOM: 2 });
    expect(result.matched).toBe(2);
    expect(result.total).toBe(3);
    expect(result.items.map((item) => item.same)).toEqual([true, false, true]);
  });

  it('내 값이 없으면 일치가 아니고 mine은 null', () => {
    const result = importantMatch(preferred, {});
    expect(result).toMatchObject({ matched: 0, total: 3 });
    expect(result.items[0]).toEqual({ field: 'BEDTIME', theirs: 3, mine: null, same: false });
  });

  it('상대가 고른 항목이 없으면 0/0', () => {
    expect(importantMatch([], { BEDTIME: 1 })).toEqual({ matched: 0, total: 0, items: [] });
  });
});
