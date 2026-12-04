// 화면을 옮긴 뒤 한 번만 띄울 안내. 기록 뒤로 가기(navigate(-n))는 state를 실을 수 없어 이 탭의 sessionStorage에 잠깐 둔다.
// 한 번 읽으면 지워지고, 탭을 닫으면 사라진다. 민감한 내용은 넣지 않는다.
const KEY = 'irummate.oneTimeToast';

export const oneTimeToast = {
  put(message: string): void {
    try {
      window.sessionStorage.setItem(KEY, message);
    } catch {
      // 저장하지 못하면 안내만 빠진다.
    }
  },
  // 읽고 지운다. 없으면 null.
  take(): string | null {
    try {
      const message = window.sessionStorage.getItem(KEY);
      if (message === null) return null;
      window.sessionStorage.removeItem(KEY);
      return message;
    } catch {
      return null;
    }
  },
};
