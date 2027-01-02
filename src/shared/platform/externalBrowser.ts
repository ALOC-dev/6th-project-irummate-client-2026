import { Browser } from '@capacitor/browser';

import { runtime } from './isNative';

function isHttpUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

// 외부 페이지 열기. http·https만 연다.
// 앱은 Android Custom Tabs·iOS 앱 안 브라우저(SFSafariViewController), 웹은 새 탭(열린 페이지가 원래 창을 조작하지 못하게).
export const externalBrowser = {
  async open(url: string): Promise<void> {
    if (!isHttpUrl(url)) throw new Error('http·https 주소만 열 수 있습니다.');
    if (runtime.isNative()) {
      await Browser.open({ url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  },
  // 앱 안 브라우저 닫기(카카오 로그인 후 앱으로 돌아왔을 때). 열려 있지 않으면 아무것도 하지 않는다. 웹은 닫을 수 없다.
  // Android는 부르지 않는다. 앱 연결 주소로 앱 화면이 앞으로 오면 그 위에 쌓인 앱 안 브라우저는 Android가 정리한다.
  // 브라우저 플러그인(@capacitor/browser 8.0.5)은 이미 닫히는 중인 창에 닫기를 보내면 직전 주소를 다시 열어,
  // 카카오 로그인 창이 저절로 다시 뜨고 쓴 state로 콜백이 반복되는 문제가 있었다.
  async close(): Promise<void> {
    if (runtime.platform() !== 'ios') return;
    try {
      await Browser.close();
    } catch {
      // 열린 창이 없을 때 플랫폼에 따라 실패로 끝난다. 닫을 것이 없다는 뜻이라 무시한다.
    }
  },
};
