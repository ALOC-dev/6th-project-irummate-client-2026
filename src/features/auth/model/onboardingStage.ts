// 1학기 src/auth/serviceFlow.js 이식. 가입 단계 판정은 이 함수 하나만 한다.
// 가드와 첫 화면 이동은 이 결과만 보고, 다른 파일에 단계 판정 조건문을 쓰지 않는다.
// 규칙은 위에서부터 검사하고 처음 맞는 줄의 단계를 돌려준다. 줄의 순서가 곧 규칙이다(ADR 0004).
// 가입 순서는 기본 정보 → 기숙사 인증(건너뛸 수 있음) → 닉네임이다.
import type { AuthStatusUser } from './authStatus';
import type { OnboardingStage } from './types';

export interface OnboardingProgress {
  // 소개 화면을 이 기기에서 끝냈는지(사용자별 기기 표시. 민감 정보 아님).
  introCompleted: boolean;
  // 기숙사 인증을 이 기기에서 건너뛰었는지. 서버는 건너뛴 것과 아직 인증하지 않은 것을 구분하지 못한다.
  certificationSkipped: boolean;
}

export function getOnboardingStage(user: AuthStatusUser | null, progress: OnboardingProgress): OnboardingStage {
  // 1. 사용자 없음, 역할을 알 수 없음, 정상 계정이 아님(정지 등) → 로그인
  if (!user || user.role === null || user.status !== 'ACTIVE') return 'login';
  // 2. 관리자. 만 14세 확인보다 먼저 본다. 서버는 관리자에게도 AGE_CONFIRMATION 단계를 주지만 확인 전 차단은 일반 회원에게만 하고,
  //    관리자 웹에는 확인 화면이 없어 먼저 보면 관리자가 들어가지 못한다.
  if (user.role === 'ADMIN') return 'admin';
  // 2-1. 만 14세 확인 기록이 없는 기존 회원(동의안 v2.0 이전 가입) → 확인 화면. 한 번 확인하면 서버가 다음 단계를 준다.
  if (user.serverStage === 'AGE_CONFIRMATION') return 'age';
  // 닉네임은 가입의 마지막 단계라, 서버에 닉네임이 있으면 가입 화면을 모두 지난 사용자다.
  const nicknameSet = user.nickname !== null;
  // 서버가 가입 단계를 주면 동의 단계는 그 값을 먼저 본다. 기본 정보·인증 승인만으로 약관 재동의를 건너뛰지 않는다.
  if (user.serverStage === 'PROFILE_CONSENT' || user.serverStage === 'TERMS_CONSENT') return 'terms';
  // 3. 이번 학기 인증 승인 + 닉네임 있음 → 앱 전체. 가입 단계보다 먼저 봐서, 다른 기기에서 로그인해도 가입 화면이 다시 나오지 않는다.
  //    닉네임 없이 승인됐으면(인증을 요청하고 닉네임을 정하기 전) 아래 8번에서 닉네임 화면으로 간다.
  if (user.certificationStatus === 'APPROVED' && nicknameSet) return 'certified';
  // 4. 약관 미동의. 서버 동의 기록의 값을 본다. 묻지 않았으면(null) 기본 정보를 냈다는 것은
  //    서버가 동의를 확인했다는 뜻이라(동의 없이는 기본 정보 제출이 403) 동의로 본다(ADR 0009).
  //    서버가 동의 단계가 아닌 가입 단계를 주었으면 필수 동의를 마친 것이다.
  const termsAgreed = user.serverStage ? true : (user.termsAgreed ?? user.detailsCompleted);
  if (!termsAgreed) return 'terms';
  // 5. 소개 미완료
  if (!progress.introCompleted) return 'intro';
  // 6. 기본 정보 미입력
  if (!user.detailsCompleted) return 'profile';
  // 7. 인증 요청 없음 + 건너뛰지 않음 + 닉네임 없음 → 기숙사 인증.
  //    닉네임이 있으면 인증 단계를 이미 지났으므로, 이 기기에 건너뜀 표시가 없어도 다시 묻지 않는다.
  if (user.certificationStatus === 'NONE' && !progress.certificationSkipped && !nicknameSet) return 'certification';
  // 8. 닉네임 없음 → 닉네임(가입 중 필수 단계. 한 번 정하면 바꿀 수 없다)
  if (!nicknameSet) return 'nickname';
  // 9. 인증 심사 중 → 앱 전체(막을 기능은 serviceAccess.ts)
  if (user.certificationStatus === 'PENDING') return 'pending';
  // 10. 인증 반려·만료·건너뜀 → 앱 전체(막을 기능은 serviceAccess.ts)
  return 'uncertified';
}
