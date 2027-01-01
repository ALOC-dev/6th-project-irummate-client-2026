import { runtime, type PlatformName } from './isNative';

export interface SmsDraft {
  // 받는 번호. 하이픈이 있어도 된다.
  to: string;
  // 문자 본문. 받은 값을 바꾸지 않고 그대로 채운다.
  body: string;
}

// 문자 앱을 여는 sms: 주소. iOS는 본문을 "&body=", Android·웹은 "?body="로 붙인다.
export function toSmsUrl({ to, body }: SmsDraft, platform: PlatformName): string {
  const recipient = to.replace(/[^\d+]/g, '');
  const separator = platform === 'ios' ? '&' : '?';
  return `sms:${recipient}${separator}body=${encodeURIComponent(body)}`;
}

// 받는 번호와 본문이 채워진 문자 앱 열기.
// 앱(Android·iOS)은 웹뷰가 http가 아닌 주소를 기기 앱에 넘기므로 플러그인이 필요 없다.
// 페이지 주소를 바꾸지 않고 링크를 눌러 연다. 주소를 바꾸면 문자 앱이 없는 브라우저(PC)에서 페이지가 다시 열려 입력과 로그인이 사라진다.
// 문자 앱이 없는 기기(iPad·PC)에서는 아무 일도 일어나지 않을 수 있다. 화면에 받는 번호와 본문을 함께 보인다.
export const smsComposer = {
  open(draft: SmsDraft): void {
    const link = document.createElement('a');
    link.href = toSmsUrl(draft, runtime.platform());
    link.rel = 'noopener';
    link.click();
  },
};
