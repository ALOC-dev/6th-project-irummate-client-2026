// 1:1 방에서 차단하고 목록으로 돌아왔을 때, 그 방도 지울지 한 번 묻기 위해 상대 번호를 잠깐 둔다.
const KEY = 'irummate.blockedChatPrompt';

export const blockedChatPrompt = {
  put(partnerId: string): void {
    try {
      window.sessionStorage.setItem(KEY, partnerId);
    } catch {
      // 저장하지 못하면 묻지 않고 방을 남겨 둔다.
    }
  },
  take(): string | null {
    try {
      const partnerId = window.sessionStorage.getItem(KEY);
      window.sessionStorage.removeItem(KEY);
      return partnerId;
    } catch {
      return null;
    }
  },
};
