import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';

// 화면 하나를 서버 데이터와 함께 시험할 때 쓴다(가짜 서버 응답은 test/msw/handlers).
// 쿼리 클라이언트는 테스트마다 새로 만들고 재시도를 끈다. 앱 전체 라우트가 필요하면 renderWithProviders를 쓴다.
export function renderWithQuery(routes: RouteObject[], initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}
