// 서버가 모르는 가입 진행 표시. 단계 판정(onboardingStage)의 두 번째 입력이다.
// 민감 정보가 아니고, 토큰은 여기 두지 않는다. 약관 동의는 서버 동의 기록으로 판정한다(ADR 0009).
import type { OnboardingProgress } from './onboardingStage';

// 사용자별로 이 기기에 남기는 완료 표시(localStorage).
// 저장소를 쓸 수 없으면(사생활 보호 모드 등) 그 화면이 다음 실행에서 한 번 더 나올 뿐이라 오류는 무시한다.
function createProgressMark(keyPrefix: string) {
  const keyOf = (userId: string) => `${keyPrefix}${userId}`;
  return {
    isCompleted(userId: string): boolean {
      try {
        return window.localStorage.getItem(keyOf(userId)) === 'true';
      } catch {
        return false;
      }
    },
    markCompleted(userId: string): void {
      try {
        window.localStorage.setItem(keyOf(userId), 'true');
      } catch {
        // 저장하지 못하면 다음 실행에서 그 화면이 한 번 더 나온다.
      }
    },
    clear(userId: string): void {
      try {
        window.localStorage.removeItem(keyOf(userId));
      } catch {
        // 지울 수 없으면 지울 것도 없다.
      }
    },
  };
}

// 소개 화면을 끝냄
export const introProgress = createProgressMark('irummate.introCompleted.');

// 닉네임 화면을 끝냄
export const nicknameProgress = createProgressMark('irummate.nicknameCompleted.');

// 기숙사 인증을 건너뜀. 서버는 건너뛴 사용자와 아직 인증 화면을 못 본 사용자를 구분하지 못한다(둘 다 NONE).
// 화면 순서를 정하는 값일 뿐이고 이용 권한이 아니다.
export const certificationSkipProgress = createProgressMark('irummate.certificationSkipped.');

export function readOnboardingProgress(userId: string): OnboardingProgress {
  return {
    introCompleted: introProgress.isCompleted(userId),
    nicknameCompleted: nicknameProgress.isCompleted(userId),
    certificationSkipped: certificationSkipProgress.isCompleted(userId),
  };
}
