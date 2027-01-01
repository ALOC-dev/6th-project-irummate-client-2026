import { describe, expect, it } from 'vitest';

import type { MatchCard } from './matchCard';
import { groupRecommendations, type LikeFilter } from './recommendationGroups';

// 한국 시각 2026-12-02 10:00
const NOW = new Date('2026-12-02T01:00:00Z');
const TODAY = '2026-12-02T09:00:00';
const YESTERDAY = '2026-12-01T09:00:00';

function card(userId: string, matchStatus: string, matchDate: string): MatchCard {
  return {
    userId,
    withdrawn: false,
    displayName: '닉네임',
    gender: null,
    age: null,
    introduce: '',
    imageUrl: null,
    department: null,
    matchPercentage: null,
    matchStatus,
    matchDate,
    smokingStatus: null,
    preferredAnswers: [],
  };
}

// 서버 순서(점수 높은 순)
const CARDS = [
  card('t-recommended', 'RECOMMENDED', TODAY),
  card('t-received', 'HEART_RECEIVED', TODAY),
  card('t-closed', 'CLOSED', TODAY),
  card('t-rejected-other', 'REJECTED_BY_OTHER', TODAY),
  card('p-matched', 'HEART_MATCHED', YESTERDAY),
  card('p-sent', 'HEART_SENT', YESTERDAY),
  card('p-rejected-other', 'REJECTED_BY_OTHER', YESTERDAY),
  card('p-confirmed', 'FINAL_CONFIRMED', YESTERDAY),
  card('p-rejected-me', 'REJECTED_BY_ME', YESTERDAY),
];

function ids(cards: MatchCard[]): string[] {
  return cards.map((c) => c.userId);
}

function group(filter: LikeFilter, revealed: string[] = []) {
  return groupRecommendations(CARDS, { now: NOW, revealedIds: new Set(revealed), filter });
}

describe('groupRecommendations', () => {
  it('오늘의 추천은 오늘 카드만 서버 순서로, 숨김 상태(내가 거절함)는 뺀다', () => {
    expect(ids(group('all').today)).toEqual(['t-recommended', 't-received', 't-closed', 't-rejected-other']);
  });

  it('공개하지 않은 오늘 카드는 모든 추천에서 빠진다', () => {
    expect(ids(group('all').all)).toEqual(['p-matched', 'p-confirmed', 'p-sent', 'p-rejected-other']);
  });

  it('모든 추천: 나를 좋아한 사람 → 오늘 공개 → 이전 추천 순(묶음 안은 서버 순서)', () => {
    expect(ids(group('all', ['t-recommended', 't-received', 't-closed']).all)).toEqual([
      't-received',
      'p-matched',
      'p-confirmed',
      't-recommended',
      't-closed',
      'p-sent',
      'p-rejected-other',
    ]);
  });

  it.each<[LikeFilter, string[]]>([
    ['likedMe', ['t-received', 'p-matched', 'p-confirmed']],
    ['likedByMe', ['p-matched', 'p-confirmed', 'p-sent']],
  ])('필터 %s', (filter, expected) => {
    const revealed = ['t-recommended', 't-received', 't-closed'];
    expect(ids(group(filter, revealed).all)).toEqual(expected);
  });

  it('한국 자정을 넘기면 어제 카드는 이전 추천이 된다', () => {
    // 한국 시각 2026-12-02 00:00:30 (UTC 12-01 15:00:30)
    const justAfterMidnight = new Date('2026-12-01T15:00:30Z');
    const { today } = groupRecommendations([card('a', 'RECOMMENDED', '2026-12-01T23:59:00'), card('b', 'RECOMMENDED', '2026-12-02T00:00:10')], {
      now: justAfterMidnight,
      revealedIds: new Set(),
      filter: 'all',
    });
    expect(ids(today)).toEqual(['b']);
  });
});
