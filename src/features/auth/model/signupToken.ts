// 신규 회원의 임시 가입 토큰(소셜 로그인 응답 SIGNUP_REQUIRED의 signupToken).
// 접근 토큰과 섞이지 않게 따로 두고, 접근 토큰처럼 메모리에만 둔다(기기 저장소에 쓰지 않음).
// 새로 고침하면 사라지고, 가입 화면은 토큰이 없으면 로그인 화면으로 보낸다. 가입에 성공하거나 취소하면 지운다.
interface PendingSignup {
  token: string;
  expiresAt: number;
}

let pending: PendingSignup | null = null;

export const signupTokenStorage = {
  // expiresIn은 초 단위(서버 응답 값).
  set(token: string, expiresInSeconds: number, now: number = Date.now()): void {
    if (!token) throw new Error('저장할 가입 토큰이 없습니다.');
    pending = { token, expiresAt: now + expiresInSeconds * 1000 };
  },
  // 만료됐으면 지우고 null.
  get(now: number = Date.now()): string | null {
    if (!pending) return null;
    if (now >= pending.expiresAt) {
      pending = null;
      return null;
    }
    return pending.token;
  },
  clear(): void {
    pending = null;
  },
};
