import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useCallback, type ReactNode } from 'react';

import { AuthProvider } from '@features/auth';

import { AppErrorBoundary } from './AppErrorBoundary';

// 순서 고정: 최후 방어선 오류 화면 → QueryClient → Auth → (라우터). Toast Provider가 필요해지면 Auth 안쪽에 둔다.
export function AppProviders({ queryClient, children }: { queryClient: QueryClient; children: ReactNode }) {
  // 로그인한 사용자가 바뀌면(다른 계정 로그인, 세션 만료로 비로그인) 새 화면이 그려지기 전에 이전 사용자의 데이터를 버린다(ADR 0031).
  // 진행 중인 요청은 취소하고, 늦게 오는 응답은 캐시에서 떨어진 쿼리에만 들어가 새 화면에 닿지 않는다.
  // 기기에 남긴 사용자별 표시·입력 내용은 지우지 않는다(로그아웃·탈퇴의 기존 정책을 따름).
  const clearUserData = useCallback(() => {
    void queryClient.cancelQueries();
    queryClient.clear();
  }, [queryClient]);

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider onUserSwitch={clearUserData}>{children}</AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
