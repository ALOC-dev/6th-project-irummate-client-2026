// 인증 창 어댑터가 iOS에서만 플러그인을 부르고, 결과를 성공·취소·미지원·실패로 나누는지 확인한다. 플러그인은 가짜로 바꾼다.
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

  it('사용자가 닫으면(CANCELLED) 취소', async () => {
    state.start.mockRejectedValue(pluginError('CANCELLED'));
    await expect(webAuth.start(options)).resolves.toEqual({ status: 'cancelled' });
  });

  it('iOS 17.4 미만(UNSUPPORTED)이면 미지원', async () => {
    state.start.mockRejectedValue(pluginError('UNSUPPORTED'));
    await expect(webAuth.start(options)).resolves.toEqual({ status: 'unsupported' });
  });

  it('그 밖의 실패(FAILED)는 그대로 던진다', async () => {
    const error = pluginError('FAILED');
    state.start.mockRejectedValue(error);
    await expect(webAuth.start(options)).rejects.toBe(error);
  });

  it.each(['android', 'web'] as const)('%s에서는 플러그인을 부르지 않고 미지원', async (platform) => {
    state.platform = platform;
    await expect(webAuth.start(options)).resolves.toEqual({ status: 'unsupported' });
    expect(state.start).not.toHaveBeenCalled();
  });
});
