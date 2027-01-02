// 사용자가 직접 입력한 내용이 기기(localStorage)에 남는 키의 접두어. 키는 접두어 뒤에 사용자 id를 붙인다.
// 자유 입력(설문 자기소개, 이룸봇 질문 등)은 개인적인 내용이 들어갈 수 있어, 로그아웃·탈퇴할 때 features/auth가 한꺼번에 지운다.
// feature끼리는 서로 import하지 않으므로, 지우는 쪽(auth)과 쓰는 쪽(roommate·chat)이 이 한 곳의 접두어를 같이 쓴다.
// 소개 완료 표시·카드 공개 기록처럼 민감하지 않은 값은 여기에 두지 않는다.
export const USER_INPUT_STORAGE_PREFIXES = {
  surveyDraft: 'irummate.surveyDraft.',
  botHistory: 'irummate.botHistory.',
  // 기본 정보 임시 저장(전화번호·학번 포함). 값 맨 위의 expiresAt(ms)이 지나면 지운다(ADR 0029 결정 11).
  basicInfoDraft: 'irummate.basicInfoDraft.',
} as const;

// 접두어에 해당하는 기기 저장 값을 모두 지운다. 저장소를 쓸 수 없으면(사생활 보호 모드 등) 지울 것도 없다.
export function clearUserInputStorage(): void {
  try {
    const prefixes = Object.values(USER_INPUT_STORAGE_PREFIXES);
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key !== null && prefixes.some((prefix) => key.startsWith(prefix))) keys.push(key);
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // 지울 수 없으면 지울 것도 없다.
  }
}

// 기한이 지났거나 읽을 수 없으면 true
function isExpired(text: string | null, now: number): boolean {
  if (text === null) return true;
  try {
    const value: unknown = JSON.parse(text);
    const expiresAt = typeof value === 'object' && value !== null ? (value as { expiresAt?: unknown }).expiresAt : undefined;
    return typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || now >= expiresAt;
  } catch {
    return true;
  }
}

// 기본 정보 임시 저장 중 기한이 지났거나 읽을 수 없는 값을 모든 사용자에 대해 지운다. 앱을 시작할 때 부른다.
// 인증하다 앱이 닫힌 뒤 그 화면을 다시 열지 않는 경우(다른 계정으로 로그인 등)에도 지우려는 것이다.
// profile 코드를 불러오지 않도록 키와 expiresAt만 본다.
export function clearExpiredBasicInfoDrafts(now: number): void {
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key === null || !key.startsWith(USER_INPUT_STORAGE_PREFIXES.basicInfoDraft)) continue;
      if (isExpired(window.localStorage.getItem(key), now)) keys.push(key);
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    // 지울 수 없으면 지울 것도 없다.
  }
}
