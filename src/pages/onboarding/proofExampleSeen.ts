// 인증 사진 예시를 이 기기에서 본 적이 있는지. 처음 들어올 때만 예시 시트를 자동으로 연다.
// 민감 정보가 아니고, 저장소를 쓸 수 없으면 예시가 한 번 더 열릴 뿐이라 오류는 무시한다.
const KEY = 'irummate.proofExampleSeen';

export const proofExampleSeen = {
  get(): boolean {
    try {
      return window.localStorage.getItem(KEY) === 'true';
    } catch {
      return false;
    }
  },
  mark(): void {
    try {
      window.localStorage.setItem(KEY, 'true');
    } catch {
      // 저장하지 못하면 다음에 한 번 더 연다.
    }
  },
};
