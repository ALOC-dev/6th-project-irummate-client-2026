import { describe, expect, it } from 'vitest';

import { pageFromSearch, searchWithPage } from './adminPageParam';

describe('pageFromSearch', () => {
  it.each([
    ['', 0],
    ['?page=1', 0],
    ['?page=3', 2],
    ['?page=0', 0],
    ['?page=-2', 0],
    ['?page=abc', 0],
    ['?page=1.5', 0],
  ])('%s → %d', (search, expected) => {
    expect(pageFromSearch(new URLSearchParams(search))).toBe(expected);
  });
});

describe('searchWithPage', () => {
  it.each([
    ['', 1, '?page=2'],
    ['?page=3', 0, ''],
    ['?status=PENDING', 2, '?status=PENDING&page=3'],
    ['?status=PENDING&page=2', 0, '?status=PENDING'],
  ])('%s → 쪽 %d → %s', (search, page, expected) => {
    expect(searchWithPage(new URLSearchParams(search), page)).toBe(expected);
  });
});
