import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { paths } from '@app/router/paths';
import { push, runtime, type PushPayload } from '@shared/platform';

import { forgetRegisteredDevice } from '../model/pushRegistration';
import { usePushNotifications } from './usePushNotifications';

let tap: ((payload: PushPayload) => void) | null = null;
let receive: ((payload: PushPayload) => void) | null = null;

function setup(initial: { active: boolean; pathname?: string }) {
  const queryClient = new QueryClient();
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
  const navigate = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  const view = renderHook(
    ({ active, pathname }: { active: boolean; pathname: string }) => usePushNotifications({ active, pathname, navigate }),
    { wrapper, initialProps: { active: initial.active, pathname: initial.pathname ?? paths.home } },
  );
  return { ...view, navigate, invalidate };
}

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(push, 'onTap').mockImplementation((handler) => {
    tap = handler;
    return () => {};
  });
  vi.spyOn(push, 'onReceive').mockImplementation((handler) => {
    receive = handler;
    return () => {};
  });
});

afterEach(() => {
  forgetRegisteredDevice();
  vi.restoreAllMocks();
});

describe('usePushNotifications', () => {
  it('로그인 복구 전에 누른 알림은 가입을 마친 상태가 된 뒤 그 화면으로 간다', () => {
    const { rerender, navigate } = setup({ active: false });

    tap?.({ type: 'CHAT_MESSAGE', targetType: 'CHAT_ROOM', targetId: '7' });
    expect(navigate).not.toHaveBeenCalled();

    rerender({ active: true, pathname: paths.home });
    expect(navigate).toHaveBeenCalledWith(paths.chatRoom('7'));
  });

  it('앱을 쓰는 중에 누른 알림은 바로 그 화면으로 간다', () => {
    const { navigate } = setup({ active: true });

    tap?.({ type: 'MATCH', targetType: 'MATCHING' });

    expect(navigate).toHaveBeenCalledWith(paths.match);
  });

  it('앱을 보고 있을 때 온 알림은 알림 목록을 다시 받는다. 보고 있는 채팅방의 메시지는 건너뛴다', () => {
    const { invalidate } = setup({ active: true, pathname: paths.chatRoom('7') });

    receive?.({ type: 'CHAT_MESSAGE', targetType: 'CHAT_ROOM', targetId: '7' });
    expect(invalidate).not.toHaveBeenCalled();

    receive?.({ type: 'MATCH', targetType: 'MATCHING' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notification'] });
  });

  it('앱에서 가입을 마치면 권한을 한 번만 묻는다', async () => {
    vi.spyOn(runtime, 'isNative').mockReturnValue(true);
    vi.spyOn(runtime, 'platform').mockReturnValue('ios');
    vi.spyOn(push, 'checkPermission').mockResolvedValue('prompt');
    const request = vi.spyOn(push, 'requestPermission').mockResolvedValue('denied');

    const first = setup({ active: true });
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    first.unmount();

    const second = setup({ active: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    second.unmount();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('웹에서는 권한을 묻지 않는다', async () => {
    vi.spyOn(runtime, 'isNative').mockReturnValue(false);
    const request = vi.spyOn(push, 'requestPermission');

    setup({ active: true });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(request).not.toHaveBeenCalled();
  });
});
