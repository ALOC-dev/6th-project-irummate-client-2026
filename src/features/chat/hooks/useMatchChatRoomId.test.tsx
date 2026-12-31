import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { resetChatMock } from '@test/msw/handlers/chat';

import { useMatchChatRoomId } from './useChat';

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

afterEach(() => resetChatMock());

describe('useMatchChatRoomId', () => {
  it('매칭 카드의 userId로 매칭 방 번호를 찾는다', async () => {
    const { result } = renderHook(() => useMatchChatRoomId('mate-prev-1'), { wrapper });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.roomId).toBe('1');
  });

  it('방이 없는 상대면 null이다', async () => {
    const { result } = renderHook(() => useMatchChatRoomId('mate-today-1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.roomId).toBeNull();
  });

  it('상대가 없으면 방 목록을 부르지 않고 바로 null이다', () => {
    const { result } = renderHook(() => useMatchChatRoomId(null), { wrapper });
    expect(result.current).toEqual({ roomId: null, isLoading: false });
  });
});
