// 기숙사 인증 상태별로 쓸 수 있는 기능. 화면은 단계를 직접 비교하지 않고 이 표만 본다.
// 아직 확정하지 않은 임시 기준이다(ADR 0004 결정 5). 기준이 바뀌면 이 표만 고친다.
// 화면을 나누는 용도이고 실제 권한은 서버가 검사한다. 서버는 매칭 API만 인증을 검사하고, 매칭 채팅방은 아직 검사하지 않는다.
import type { OnboardingStage } from './types';

// 표에 없는 기능(홈·매이트·매이트 채팅·이룸봇·MY)은 앱에 들어온 사용자면 모두 쓸 수 있다.
export type RestrictedService = 'matching' | 'matchChat';

// open: 사용 가능, reviewing: 심사 중 안내, certificationRequired: 인증하기 안내
export type ServiceAccess = 'open' | 'reviewing' | 'certificationRequired';

const ACCESS: Partial<Record<OnboardingStage, Record<RestrictedService, ServiceAccess>>> = {
  certified: { matching: 'open', matchChat: 'open' },
  pending: { matching: 'reviewing', matchChat: 'reviewing' },
  uncertified: { matching: 'certificationRequired', matchChat: 'certificationRequired' },
};

// 표에 없는 단계(가입 중 등)는 앱 화면을 열 수 없으므로 막힌 것으로 본다.
export function getServiceAccess(stage: OnboardingStage | undefined, service: RestrictedService): ServiceAccess {
  return (stage && ACCESS[stage]?.[service]) ?? 'certificationRequired';
}
