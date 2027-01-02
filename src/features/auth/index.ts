// 계약 파일: 바꿀 때 상대의 리뷰가 필요하다. 기존 이름은 바꾸지 않고 선택 필드만 추가한다.

// B용: 세션·토큰
export type { OnboardingStage, Session, SessionStartError, SessionStatus, SessionUser } from './model/types';
export { useSession } from './hooks/useSession';
export { getAccessToken } from './model/clientBindings';

// app용: Provider, 통신 계층 등록
export { AuthProvider } from './model/AuthContext';
export { authClientBindings } from './model/clientBindings';
export { useRevalidateSession } from './hooks/useRevalidateSession';

// 페이지용: 기숙사 인증 상태별로 쓸 수 있는 기능
export { getServiceAccess } from './model/serviceAccess';
export type { RestrictedService, ServiceAccess } from './model/serviceAccess';

// A 페이지용: 소개 완료와 인증 건너뜀 표시(각 화면이 남기고, 개발용 MSW 시나리오도 쓴다)
export { certificationSkipProgress, introProgress } from './model/onboardingProgress';

// A 페이지용: 로그인·콜백·로그아웃·탈퇴
export { useKakaoLogin } from './hooks/useKakaoLogin';
export type { KakaoLogin, UseKakaoLoginOptions } from './hooks/useKakaoLogin';
export { tryClaimKakaoCallback } from './model/kakaoOAuthState';
export { useKakaoCallback } from './hooks/useKakaoCallback';
export type { KakaoCallbackFailure, KakaoCallbackResult } from './hooks/useKakaoCallback';
export { useLogout } from './hooks/useLogout';
export type { Logout } from './hooks/useLogout';
export { useWithdraw } from './hooks/useWithdraw';
export type { Withdraw } from './hooks/useWithdraw';
export { KakaoLoginButton } from './components/KakaoLoginButton';
export type { KakaoLoginButtonProps } from './components/KakaoLoginButton';
export { AppleLoginButton } from './components/AppleLoginButton';
export type { AppleLoginButtonProps } from './components/AppleLoginButton';
export { canUseAppleLogin } from './model/appleLogin';
export { AGE_CONFIRMATION, AGE_DOCUMENT_VERSION } from './model/ageConfirmation';
export type { AgeConfirmation } from './model/ageConfirmation';
export { useAppleLogin } from './hooks/useAppleLogin';
export type { AppleLogin, AppleLoginResult } from './hooks/useAppleLogin';
export { useReviewLogin } from './hooks/useReviewLogin';
export type { ReviewLogin } from './hooks/useReviewLogin';
// A 페이지용: 늦게 온 로그인 응답 때문에 비로그인으로 바뀌었는지(로그인 화면 안내, ADR 0030)
export { consumeSessionResetNotice } from './model/sessionResetNotice';
// A 페이지용: 신규 회원 가입(임시 가입 토큰)과 기존 회원의 만 14세 확인(ADR 0024)
export { useSignup } from './hooks/useSignup';
export type { Signup, SignupResult } from './hooks/useSignup';
export type { SignupConsents } from './model/socialLogin';
export { useConfirmAge } from './hooks/useConfirmAge';
export type { ConfirmAge } from './hooks/useConfirmAge';
