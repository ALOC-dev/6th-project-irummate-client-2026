// 차단한 뒤 목록에서 지운 1:1 채팅방의 상대. 서버에 방을 지우는 API가 없어 이 기기(localStorage)에서만 숨긴다.
// 차단을 풀면 방이 다시 보인다(목록이 차단 여부를 함께 본다).
const keyOf = (userId: string) => `irummate.hiddenChats.${userId}`;

function read(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(keyOf(userId)) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function write(userId: string, partnerIds: string[]): void {
  try {
    window.localStorage.setItem(keyOf(userId), JSON.stringify(partnerIds));
  } catch {
    // 저장하지 못하면 방이 목록에 남을 뿐이다.
  }
}

export const hiddenChats = {
  list: read,
  hide(userId: string, partnerId: string): void {
    write(userId, [...new Set([...read(userId), partnerId])]);
  },
  show(userId: string, partnerId: string): void {
    write(userId, read(userId).filter((id) => id !== partnerId));
  },
};
