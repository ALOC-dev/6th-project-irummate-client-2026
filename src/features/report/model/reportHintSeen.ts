// 신고 방법 힌트를 본 적이 있는지. 사용자와 화면별로 이 기기(localStorage)에 둔다.
// 저장소를 쓸 수 없으면 힌트가 한 번 더 나올 뿐이라 오류는 무시한다.
export type ReportHintPlace = 'mate' | 'chat';

const keyOf = (place: ReportHintPlace, userId: string) => `irummate.reportHintSeen.${place}.${userId}`;

export const reportHintSeen = {
  get(place: ReportHintPlace, userId: string): boolean {
    try {
      return window.localStorage.getItem(keyOf(place, userId)) === 'true';
    } catch {
      return false;
    }
  },
  mark(place: ReportHintPlace, userId: string): void {
    try {
      window.localStorage.setItem(keyOf(place, userId), 'true');
    } catch {
      // 저장하지 못하면 다음에 한 번 더 나온다.
    }
  },
};
