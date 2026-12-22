import { runtime } from '@shared/platform';

// Apple 로그인을 보여 줄 기기인지. iOS 앱에서만 제공한다.
// Android는 App Store 심사 지침 4.8 대상이 아니고, 웹(개발 서버·테스트 배포·관리자 웹)은 서버가 iOS 앱의 토큰만 받아 쓰지 않는다.
export function canUseAppleLogin(): boolean {
  return runtime.platform() === 'ios';
}
