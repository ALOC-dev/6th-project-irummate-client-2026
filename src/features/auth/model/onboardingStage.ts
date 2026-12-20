// 1학기 src/auth/serviceFlow.js 이식. 가입 단계 판정은 이 함수 하나만 한다.
// 가드와 첫 화면 이동은 이 결과만 보고, 다른 파일에 단계 판정 조건문을 쓰지 않는다.
// 규칙은 위에서부터 검사하고 처음 맞는 줄의 단계를 돌려준다. 줄의 순서가 곧 규칙이다(ADR 0004).
import type { AuthStatusUser } from './authStatus';
import type { OnboardingStage } from './types';

export interface OnboardingProgress {
  // 소개 화면을 이 기기에서 끝냈는지(사용자별 기기 표시. 민감 정보 아님).
  introCompleted: boolean;
  // 닉네임 화면을 이 기기에서 끝냈는지. 서버는 가입 때 카카오 닉네임을 넣어 두어 비어 있는지로는 알 수 없다.
  nicknameCompleted: boolean;
  // 기숙사 인증을 이 기기에서 건너뛰었는지. 서버는 건너뛴 것과 아직 인증하지 않은 것을 구분하지 못한다.
  certificationSkipped: boolean;
}

export function getOnboardingStage(user: AuthStatusUser | null, progress: OnboardingProgress): OnboardingStage {
  // 1. 사용자 없음, 역할을 알 수 없음, 정상 계정이 아님(정지 등) → 로그인
  if (!user || user.role === null || user.status !== 'ACTIVE') return 'login';
  // 2. 관리자
  if (user.role === 'ADMIN') return 'admin';
  // 3. 이번 학기 인증 승인 → 앱 전체. 가입 단계보다 먼저 봐서, 다른 기기에서 로그인해도 가입 화면이 다시 나오지 않는다.
  if (user.certificationStatus === 'APPROVED') return 'certified';
  // 4. 약관 미동의. 서버 동의 기록의 값을 본다. 묻지 않았으면(null) 기본 정보를 냈다는 것은
  //    서버가 동의를 확인했다는 뜻이라(동의 없이는 기본 정보 제출이 403) 동의로 본다(ADR 0009).
  const termsAgreed = user.termsAgreed ?? user.detailsCompleted;
  if (!termsAgreed) return 'terms';
  // 5. 소개 미완료
  if (!progress.introCompleted) return 'intro';
  // 6. 기본 정보 미입력
  if (!user.detailsCompleted) return 'profile';
  // 7. 인증 심사 중 → 앱 전체(막을 기능은 serviceAccess.ts). 가입을 마친 것이라 닉네임을 다시 묻지 않는다.
  if (user.certificationStatus === 'PENDING') return 'pending';
  // 8. 인증 반려·만료 → 앱 전체(막을 기능은 serviceAccess.ts). 인증을 요청한 적이 있어 가입을 마친 사용자다.
  if (user.certificationStatus === 'REJECTED' || user.certificationStatus === 'EXPIRED') return 'uncertified';
  // 9. 닉네임 미완료 → 닉네임(가입 중 필수 단계. 다른 기기에서 이어 하면 다시 나오고, 그때 고칠 수 있다)
  if (!progress.nicknameCompleted) return 'nickname';
  // 10. 인증 요청 없음 → 건너뛰었으면 앱 전체, 아니면 기숙사 인증
  return progress.certificationSkipped ? 'uncertified' : 'certification';
}
