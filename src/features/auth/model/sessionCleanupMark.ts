// 앱 시작 정리 표시(ADR 0030). 늦게 온 로그인 응답의 세션이 기기 재발급 쿠키에 남았는데, 서버에서 아직 끊지 못했다는 뜻이다.
// 다음 실행의 시작 확인은 이 표시가 있으면 쿠키의 세션으로 들어가지 않고 끊는다.
// 토큰은 두지 않는다. 표시 하나뿐이라 민감 정보가 아니다(onboardingProgress와 같은 기기 저장소).
// 저장소를 쓸 수 없으면 표시가 남지 않는다. 그때는 다음 실행에서 남은 세션으로 들어갈 수 있다.
const KEY = 'irummate.sessionCleanupPending';

// 표시를 남기거나 지울 때마다 바뀐다. 이전 정리의 완료가 나중에 남긴 표시를 지우지 못하게 한다.
let version = 0;

function write(pending: boolean): void {
  try {
    if (pending) window.localStorage.setItem(KEY, 'true');
    else window.localStorage.removeItem(KEY);
  } catch {
    // 저장소를 쓸 수 없다. 위 설명대로 표시 없이 지나간다.
  }
}

export const sessionCleanupMark = {
  isSet(): boolean {
    try {
      return window.localStorage.getItem(KEY) === 'true';
    } catch {
      return false;
    }
  },
  // 표시를 남기고, 서버에서 세션을 끊었을 때 부를 함수를 돌려준다.
  // 그 사이 표시를 다시 남겼거나(다른 세션) 지웠으면(새 로그인이 쿠키를 덮음) 돌려준 함수는 아무것도 하지 않는다.
  set(): () => void {
    version += 1;
    const mine = version;
    write(true);
    return () => {
      if (version !== mine) return;
      version += 1;
      write(false);
    };
  },
  clear(): void {
    version += 1;
    write(false);
  },
};
