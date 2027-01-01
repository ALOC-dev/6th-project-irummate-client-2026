import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { push, runtime } from '@shared/platform';
import { fail, ok } from '@test/msw/handlers/envelope';
import { server } from '@test/msw/server';

import { getInstallationId } from './installationId';
import { forgetRegisteredDevice, syncPushDevice, unregisterCurrentDevice } from './pushRegistration';

interface Sent {
  method: string;
  installationId: string;
  body: unknown;
}

function recordPushRequests(): Sent[] {
  const sent: Sent[] = [];
  server.use(
    http.put('*/api/push-tokens/:installationId', async ({ params, request }) => {
      sent.push({ method: 'PUT', installationId: String(params.installationId), body: await request.json() });
      return ok(null);
    }),
    http.delete('*/api/push-tokens/:installationId', ({ params }) => {
      sent.push({ method: 'DELETE', installationId: String(params.installationId), body: null });
      return ok(null);
    }),
  );
  return sent;
}

beforeEach(() => {
  vi.spyOn(runtime, 'isNative').mockReturnValue(true);
  vi.spyOn(runtime, 'platform').mockReturnValue('android');
});

afterEach(() => {
  forgetRegisteredDevice();
  vi.restoreAllMocks();
});

describe('pushRegistration', () => {
  it('권한이 있으면 설치 번호로 FCM 토큰을 등록하고, 같은 토큰은 다시 보내지 않는다', async () => {
    vi.spyOn(push, 'checkPermission').mockResolvedValue('granted');
    vi.spyOn(push, 'getToken').mockResolvedValue('fcm-1');
    const sent = recordPushRequests();

    await syncPushDevice();
    await syncPushDevice();

    expect(sent).toEqual([{ method: 'PUT', installationId: getInstallationId(), body: { token: 'fcm-1', platform: 'ANDROID' } }]);
  });

  it('토큰이 바뀌면 같은 설치 번호로 다시 등록한다', async () => {
    vi.spyOn(push, 'checkPermission').mockResolvedValue('granted');
    vi.spyOn(push, 'getToken').mockResolvedValue('fcm-1');
    const sent = recordPushRequests();

    await syncPushDevice();
    await syncPushDevice('fcm-2');

    expect(sent.map((item) => item.body)).toEqual([
      { token: 'fcm-1', platform: 'ANDROID' },
      { token: 'fcm-2', platform: 'ANDROID' },
    ]);
    expect(new Set(sent.map((item) => item.installationId)).size).toBe(1);
  });

  it('권한을 거두면 등록을 푼다. 등록한 적이 없으면 아무것도 보내지 않는다', async () => {
    const permission = vi.spyOn(push, 'checkPermission').mockResolvedValue('denied');
    vi.spyOn(push, 'getToken').mockResolvedValue('fcm-1');
    const sent = recordPushRequests();

    await syncPushDevice();
    expect(sent).toEqual([]);

    permission.mockResolvedValue('granted');
    await syncPushDevice();
    permission.mockResolvedValue('denied');
    await syncPushDevice();

    expect(sent.map((item) => item.method)).toEqual(['PUT', 'DELETE']);
  });

  it('로그아웃 전 해제는 설치 번호로 DELETE를 보낸다', async () => {
    const sent = recordPushRequests();

    await unregisterCurrentDevice();

    expect(sent).toEqual([{ method: 'DELETE', installationId: getInstallationId(), body: null }]);
  });

  it('웹에서는 아무것도 보내지 않는다', async () => {
    vi.spyOn(runtime, 'platform').mockReturnValue('web');
    vi.spyOn(push, 'checkPermission').mockResolvedValue('granted');
    vi.spyOn(push, 'getToken').mockResolvedValue('fcm-1');
    const sent = recordPushRequests();

    await syncPushDevice();
    await unregisterCurrentDevice();

    expect(sent).toEqual([]);
  });

  it('서버 오류는 잠시 뒤 다시 시도하고, 끝내 실패해도 오류를 던지지 않는다', async () => {
    vi.useFakeTimers();
    vi.spyOn(push, 'checkPermission').mockResolvedValue('granted');
    vi.spyOn(push, 'getToken').mockResolvedValue('fcm-1');
    let calls = 0;
    server.use(
      http.put('*/api/push-tokens/:installationId', () => {
        calls += 1;
        return fail(500, 'INTERNAL_ERROR', '서버 오류');
      }),
    );

    const running = syncPushDevice();
    await vi.runAllTimersAsync();
    await expect(running).resolves.toBeUndefined();
    expect(calls).toBe(3);
    vi.useRealTimers();
  });
});

describe('getInstallationId', () => {
  it('한 번 만든 UUID를 계속 쓴다', () => {
    const first = getInstallationId();
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(getInstallationId()).toBe(first);
  });
});
