import kakaoLoginImage from '../assets/kakao_login_kr.svg';
import { LoginImageButton } from './LoginImageButton';

export interface KakaoLoginButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

// 카카오 공식 로그인 버튼(완성형, 한국어 "카카오 로그인") SVG. 색·심볼·글자는 공식 파일 그대로 두고,
// 모서리만 카카오 디자인 가이드의 12px로 맞췄다.
export function KakaoLoginButton(props: KakaoLoginButtonProps) {
  return <LoginImageButton {...props} src={kakaoLoginImage} label="카카오 로그인" spinnerClassName="text-fg-strong" />;
}
