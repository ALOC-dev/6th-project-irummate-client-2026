// 인증 창 어댑터가 앱(iOS·Android)에서만 플러그인을 부르고, 결과를 성공·취소·미지원·실패로 나누는지 확인한다. 플러그인은 가짜로 바꾼다.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  platform: 'ios' as 'web' | 'android' | 'ios',
  start: vi.fn(),
}));

vi.mock('./isNative', () => ({
  runtime: {
    isNative: () => state.platform !== 'web',
    platform: () => state.platform,
  },
}));

vi.mock('@capacitor/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@capacitor/core')>()),
  registerPlugin: () => ({ start: state.start }),
}));

let webAuth: typeof import('./webAuth').webAuth;

// 테스트 준비 파일이 진짜 어댑터를 먼저 불러 둘 수 있으므로, 모듈 기록을 비운 뒤 다시 불러 가짜 플러그인을 연결한다.
beforeAll(async () => {
  vi.resetModules();
  ({ webAuth } = await import('./webAuth'));
});

const options = { url: 'https://kauth.kakao.com/oauth/authorize', callbackHost: 'test.example.com', callbackPath: '/cb' };

function pluginError(code: string) {
  return Object.assign(new Error(code), { code });
}

beforeEach(() => {
  state.platform = 'ios';
  state.start.mockReset();
});

describe('webAuth', () => {
  it('iOS: 넘긴 값 그대로 플러그인을 부르고 받은 주소를 돌려준다', async () => {
    state.start.mockResolvedValue({ url: 'https://test.example.com/cb?code=c' });

    await expect(webAuth.start(options)).resolves.toEqual({
      status: 'success',
      url: 'https://test.example.com/cb?code=c',
    });
    expect(state.start).toHaveBeenCalledWith(options);
  });

  it('Android: 같은 플러그인(인증 탭)을 부르고 받은 주소를 돌려준다', async () => {
    state.platform = 'android';
    state.start.mockResolvedValue({ url: 'https://test.example.com/cb?code=c' });

    await expect(webAuth.start(options)).resolves.toEqual({
      status: 'success',
      url: 'https://test.example.com/cb?code=c',
    });
    expect(state.start).toHaveBeenCalledWith(options);
  });

  it('사용자가 닫으면(CANCELLED) 취소', async () => {
    state.start.mockRejectedValue(pluginError('CANCELLED'));
    await expect(webAuth.start(options)).resolves.toEqual({ status: 'cancelled' });
  });

  // UNSUPPORTED: iOS 17.4 미만, 인증 탭을 지원하지 않는 Android 브라우저
  // VERIFICATION_FAILED: Android 브라우저가 콜백 도메인 연결을 확인하지 못함. 앱 안 브라우저로 돌아가도록 미지원으로 돌려준다
  it.each(['UNSUPPORTED', 'VERIFICATION_FAILED'])('%s이면 미지원', async (code) => {
    state.start.mockRejectedValue(pluginError(code));
    await expect(webAuth.start(options)).resolves.toEqual({ status: 'unsupported' });
  });

  // VERIFICATION_TIMED_OUT(Android 연결 확인 시간 초과)은 대체 경로로 보내지 않고 던져서, 로그인 화면이 안내하게 한다
  it.each(['FAILED', 'VERIFICATION_TIMED_OUT'])('그 밖의 실패(%s)는 그대로 던진다', async (code) => {
    const error = pluginError(code);
    state.start.mockRejectedValue(error);
    await expect(webAuth.start(options)).rejects.toBe(error);
  });

  it('웹에서는 플러그인을 부르지 않고 미지원', async () => {
    state.platform = 'web';
    await expect(webAuth.start(options)).resolves.toEqual({ status: 'unsupported' });
    expect(state.start).not.toHaveBeenCalled();
  });
});
