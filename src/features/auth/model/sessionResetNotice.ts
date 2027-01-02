// 늦게 온 로그인 응답 때문에 로그인 중이던 사용자를 비로그인으로 바꿨다는 표시(ADR 0030).
// 로그인 화면이 한 번 읽어 안내하고 지운다. 메모리에만 둔다.
let raised = false;

export const sessionResetNotice = {
  raise(): void {
    raised = true;
  },
  // 표시가 있으면 true를 돌려주고 지운다.
  consume(): boolean {
    const wasRaised = raised;
    raised = false;
    return wasRaised;
  },
};

export function consumeSessionResetNotice(): boolean {
  return sessionResetNotice.consume();
}
