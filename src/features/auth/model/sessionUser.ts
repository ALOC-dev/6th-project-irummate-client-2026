import type { AuthStatusUser } from './authStatus';
import type { OnboardingStage, SessionUser } from './types';

// 판정용 사용자 + 판정한 단계 → 화면용 세션 사용자.
// 닉네임을 아직 정하지 않았으면(null) 빈 문자열로 둔다. 세션 계약(SessionUser.nickname: string)은 그대로 유지한다.
export function toSessionUser(user: AuthStatusUser, stage: OnboardingStage): SessionUser {
  return { id: user.id, nickname: user.nickname ?? '', dormRoom: null, stage };
}
