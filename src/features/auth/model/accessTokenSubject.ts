// 접근 토큰(JWT)의 subject를 읽는다. 서버는 subject에 인증 상태 응답의 user.id와 같은 값(해시한 사용자 id)을 넣는다.
// 서명은 검사하지 않는다. 늦게 온 로그인 응답이 지금 사용자의 것인지 가려 정리를 건너뛸 때만 쓴다(ADR 0030).
// 읽지 못하면 null이고, 부른 쪽은 다른 사용자로 보고 정리한다. 토큰과 읽은 값은 기록하지 않는다.
export function readAccessTokenSubject(accessToken: string): string | null {
  const payload = accessToken.split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    if (typeof claims !== 'object' || claims === null) return null;
    const subject = (claims as { sub?: unknown }).sub;
    return typeof subject === 'string' && subject ? subject : null;
  } catch {
    return null;
  }
}
