// Apple 로그인 어댑터가 플러그인에 nonce를 그대로 넘기고, 취소와 실패를 나누는지 확인한다. 플러그인은 가짜로 바꾼다.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ platform: 'ios' as 'web' | 'android' | 'ios' }));

vi.mock('./isNative', () => ({
  runtime: {
    isNative: () => state.platform !== 'web',
    platform: () => state.platform,
  },
}));

vi.mock('@capacitor-community/apple-sign-in', () => ({
  SignInWithApple: { authorize: vi.fn() },
}));

let SignInWithApple: typeof import('@capacitor-community/apple-sign-in').SignInWithApple;
let appleSignIn: typeof import('./appleSignIn').appleSignIn;

// 테스트 준비 파일이 진짜 어댑터를 먼저 불러 둘 수 있으므로, 모듈 기록을 비운 뒤 다시 불러 가짜 플러그인을 연결한다.
beforeAll(async () => {
  vi.resetModules();
  ({ SignInWithApple } = await import('@capacitor-community/apple-sign-in'));
  ({ appleSignIn } = await import('./appleSignIn'));
});

function pluginResponse(overrides: Partial<{ identityToken: string; authorizationCode: string }> = {}) {
  return {
    response: {
      user: 'apple-user',
      email: null,
      givenName: null,
      familyName: null,
      identityToken: 'id-token',
      authorizationCode: 'auth-code',
      ...overrides,
    },
  };
}

beforeEach(() => {
  state.platform = 'ios';
  vi.clearAllMocks();
});

describe('appleSignIn', () => {
  it('nonce를 그대로 넘기고 이름·이메일 범위는 요청하지 않는다', async () => {
    vi.mocked(SignInWithApple.authorize).mockResolvedValue(pluginResponse());

    await expect(appleSignIn.authorize('server-nonce')).resolves.toEqual({
      status: 'success',
      credential: { identityToken: 'id-token', authorizationCode: 'auth-code' },
    });
    const options = vi.mocked(SignInWithApple.authorize).mock.calls[0]?.[0];
    expect(options?.nonce).toBe('server-nonce');
    expect(options?.scopes).toBeUndefined();
  });

  it.each([
    ['영어', 'The operation couldn’t be completed. (com.apple.AuthenticationServices.AuthorizationError error 1001.)'],
    ['한국어', '작업을 완료할 수 없습니다.(com.apple.AuthenticationServices.AuthorizationError 오류 1001.)'],
  ])('로그인 창을 닫으면(%s 문구) 취소로 돌려준다', async (_, message) => {
    vi.mocked(SignInWithApple.authorize).mockRejectedValue(new Error(message));

    await expect(appleSignIn.authorize('n')).resolves.toEqual({ status: 'cancelled' });
  });

  it('취소가 아닌 오류(예: 1000 알 수 없음)는 그대로 던진다', async () => {
    const error = new Error('(com.apple.AuthenticationServices.AuthorizationError error 1000.)');
    vi.mocked(SignInWithApple.authorize).mockRejectedValue(error);

    await expect(appleSignIn.authorize('n')).rejects.toBe(error);
  });

  it('토큰이나 코드가 비어 있으면 실패', async () => {
    vi.mocked(SignInWithApple.authorize).mockResolvedValue(pluginResponse({ identityToken: '' }));

    await expect(appleSignIn.authorize('n')).rejects.toThrow();
  });

  it.each(['android', 'web'] as const)('%s에서는 플러그인을 부르지 않고 실패', async (platform) => {
    state.platform = platform;

    await expect(appleSignIn.authorize('n')).rejects.toThrow();
    expect(SignInWithApple.authorize).not.toHaveBeenCalled();
  });
});
