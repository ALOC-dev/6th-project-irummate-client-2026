// 1학기 matchingCardQueue.getPreservedIndex 이식.
// 목록이 새로 와도(좋아요 후 재조회 등) 보던 사람을 계속 보여 준다. 그 사람이 빠졌으면 같은 자리(끝을 넘으면 마지막)를 보인다.
// 순환 탐색·스와이프 전환은 옮기지 않는다(오늘의 추천은 앞뒤로 넘기는 가로 목록이라서).
export function preservedIndex(
  people: readonly { userId: string }[],
  activeUserId: string | null,
  fallbackIndex: number,
): number {
  if (people.length === 0) return 0;
  const activeIndex = activeUserId === null ? -1 : people.findIndex((person) => person.userId === activeUserId);
  return activeIndex >= 0 ? activeIndex : Math.min(Math.max(fallbackIndex, 0), people.length - 1);
}
