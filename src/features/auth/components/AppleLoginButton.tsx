import appleLoginImage from '../assets/apple_signup_kr_black.svg';
import { LoginImageButton } from './LoginImageButton';

export interface AppleLoginButtonProps {
  onClick: () => void;
  loading?: boolean;
  className?: string;
}

// Apple 로그인 버튼(검정, "Apple로 등록"). Apple이 제공하는 로고를 그대로 쓰고,
// 크기(336×46)와 모서리(12px)를 카카오 버튼과 같게 맞췄다(다른 로그인 버튼보다 작지 않게).
// Android에서는 보이지 않는다(canUseAppleLogin).
export function AppleLoginButton(props: AppleLoginButtonProps) {
  return <LoginImageButton {...props} src={appleLoginImage} label="Apple로 등록" spinnerClassName="text-fg-on-brand" />;
}
