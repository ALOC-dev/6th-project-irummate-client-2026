// 오늘의 추천 카드 공개 기록. 눌러서 공개한 카드만 "모든 추천"에 올라간다.
// 기기별 편의 기능이라 사용자별로 이 기기(localStorage)에 두고, 날짜가 바뀌면 지난 기록은 버린다.
// 저장소를 쓸 수 없으면(사생활 보호 모드 등) 공개를 한 번 더 누를 뿐이라 오류는 무시한다.

const KEY_PREFIX = 'irummate.revealedCards.';

interface Stored {
  date: string;
  ids: string[];
}

function keyOf(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

function readStored(userId: string): Stored | null {
  try {
    const raw = window.localStorage.getItem(keyOf(userId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { date, ids } = parsed as Record<string, unknown>;
    if (typeof date !== 'string' || !Array.isArray(ids)) return null;
    return { date, ids: ids.filter((id): id is string => typeof id === 'string') };
  } catch {
    return null;
  }
}

export const revealedCards = {
  // today: 한국 날짜 'YYYY-MM-DD'
  read(userId: string, today: string): Set<string> {
    const stored = readStored(userId);
    return new Set(stored && stored.date === today ? stored.ids : []);
  },
  reveal(userId: string, today: string, cardUserId: string): Set<string> {
    const ids = revealedCards.read(userId, today);
    ids.add(cardUserId);
    try {
      window.localStorage.setItem(keyOf(userId), JSON.stringify({ date: today, ids: [...ids] } satisfies Stored));
    } catch {
      // 저장하지 못하면 다음에 다시 공개하면 된다.
    }
    return ids;
  },
  clear(userId: string): void {
    try {
      window.localStorage.removeItem(keyOf(userId));
    } catch {
      // 지울 수 없으면 지울 것도 없다.
    }
  },
};
