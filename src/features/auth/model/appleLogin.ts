import { runtime } from '@shared/platform';

// Apple 로그인을 보여 줄 기기인지. Android 앱에서는 제공하지 않는다(App Store 심사 지침 4.8은 iOS에만 해당).
// iOS 앱과 웹(개발·테스트 배포)에서는 보인다.
export function canUseAppleLogin(): boolean {
  return runtime.platform() !== 'android';
}
